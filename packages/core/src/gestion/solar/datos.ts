import { dinero, estadoCotizacion, totales } from "@voltac/core/accounting/comun";
import { anotar, enTransaccion, guardarRenglones, siguienteNumero } from "@voltac/core/accounting/servidor";
import { buscarTecho } from "@voltac/core/dimensionamiento";
import type { EntradaDimensionamiento, ResultadoDimensionamiento } from "@voltac/core/dimensionamiento";
import { hoy, sumarDias } from "@voltac/core/fechas";
import { anotarEnLead, ponerEnEtapa } from "@voltac/core/prospectos";
import { avanza } from "@voltac/core/prospectos/etapas";
import { esSolar } from "../comun";
import { abrirContable, empresaDelLead } from "../clientes";
import { anotarProyecto, crearProyecto, marcarTarea, type DatosProyecto, type Falla } from "../proyectos";
import { baseSolar } from "./base";
import {
  ESTADOS_MATERIAL, ESTADOS_TRAMITE, GRUPOS, HITO, TRAMITES, materialesDe, presupuesto, renglonesDe,
  type CotizacionDelProyecto, type Ficha, type Material, type Tramite,
} from "./comun";

/** La parte fotovoltaica de un proyecto. Quien llama ya comprobó el permiso. */

/* eslint-disable @typescript-eslint/no-explicit-any */
type Hecho = Falla | undefined;
const YA_NO: Falla = { error: "Eso ya no existe. Actualiza la página." };
const texto = (v: unknown, largo = 200) => String(v ?? "").trim().slice(0, largo);
const dia = (v: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v ?? "")) ? String(v) : null);

const TEXTOS = ["direccion", "municipio", "operador", "cuenta", "acometida", "techo", "inversor", "estructura", "monitoreo"] as const;
const NUMEROS = ["consumo_kwh", "potencia_kwp", "paneles", "panel_wp", "generacion_kwh", "area_m2", "bateria_kwh", "garantia_meses", "mano_obra", "ingenieria", "transporte", "imprevistos_pct", "utilidad_pct"] as const;
export type DatosFicha = Partial<Record<(typeof TEXTOS)[number], string> & Record<(typeof NUMEROS)[number], number>>;

/** Lo que se puede elegir al crear un proyecto: los estudios ya hechos y los leads. */
export async function opciones() {
  const db = await baseSolar();
  const [estudios, leads] = await Promise.all([
    db.all("SELECT e.id, e.titulo, e.lead_id, q.fullName lead, json_extract(e.entrada, '$.modalidad') modalidad FROM estudios_dimensionamiento e LEFT JOIN quotes q ON q.id = e.lead_id ORDER BY e.id DESC LIMIT 100"),
    db.all("SELECT id, fullName nombre, location municipio, objective objetivo FROM quotes WHERE COALESCE(isDeleted, 0) = 0 AND stage != 'Perdido' ORDER BY id DESC LIMIT 300"),
  ]);
  return {
    estudios: estudios as { id: number; titulo: string; lead_id: number | null; lead: string | null; modalidad: string }[],
    leads: leads as { id: number; nombre: string; municipio: string | null; objetivo: string | null }[],
  };
}

/** Lo crea con su cronograma, sus trámites y la lista de materiales; si viene de un estudio, ya con sus cifras. */
export async function crearSolar(d: DatosProyecto & { lead_id?: number | null; estudio_id?: number | null }, autor: string, conPlantilla: boolean): Promise<Falla | { id: number }> {
  const db = await baseSolar();
  const estudio = d.estudio_id ? await db.get("SELECT * FROM estudios_dimensionamiento WHERE id = ?", [d.estudio_id]) : null;
  const deLead = d.lead_id || estudio?.lead_id || null;
  const lead = deLead ? await db.get("SELECT * FROM quotes WHERE id = ? AND COALESCE(isDeleted, 0) = 0", [deLead]) : null;
  let empresa = d.empresa_id || null;
  if (!empresa && lead && texto(d.nombre)) {
    const r = await empresaDelLead(lead.id);
    if ("error" in r) return r;
    empresa = r.id;
  }
  const r = await crearProyecto({ ...d, empresa_id: empresa }, autor, conPlantilla);
  if ("error" in r) return r;

  const entrada = estudio ? (JSON.parse(estudio.entrada) as EntradaDimensionamiento) : null;
  const calculo = estudio ? (JSON.parse(estudio.resultado) as ResultadoDimensionamiento) : null;
  const s = calculo?.sistema;
  const f = {
    lead_id: lead?.id ?? null, estudio_id: estudio?.id ?? null, direccion: texto(lead?.address), municipio: texto(lead?.location), acometida: texto(lead?.gridType), techo: entrada?.tipoTecho ? buscarTecho(entrada.tipoTecho).nombre : "",
    consumo_kwh: entrada?.consumoMensualKwh ?? (Number(lead?.consumption) || 0), potencia_kwp: s?.potenciaKwp ?? 0, paneles: s?.numeroPaneles ?? 0, panel_wp: s?.panelWp ?? 0,
    generacion_kwh: Math.round(s?.generacionMensualKwh ?? 0), area_m2: s?.areaRequeridaM2 ?? 0, bateria_kwh: d.tipo === "fv_red" ? 0 : (s?.bateriaKwh ?? 0), estimado: Math.round(calculo?.inversion.subtotal ?? 0),
  };
  const campos = Object.keys(f);
  await db.run(`INSERT INTO fv_fichas (gestion_id, ${campos.join(", ")}) VALUES (?, ${campos.map(() => "?").join(", ")})`, [r.id, ...Object.values(f)]);
  for (const m of materialesDe(d.tipo!, f)) await db.run("INSERT INTO fv_materiales (gestion_id, grupo, nombre, cantidad, unidad) VALUES (?, ?, ?, ?, ?)", [r.id, m.grupo, m.nombre, m.cantidad, m.unidad]);
  for (const t of TRAMITES[d.tipo!] ?? []) await db.run("INSERT INTO fv_tramites (gestion_id, clave, nombre, ante, nota) VALUES (?, ?, ?, ?, ?)", [r.id, t.clave, t.nombre, t.ante, t.nota]);
  if (lead) {
    if (avanza(lead.stage, "En análisis")) await ponerEnEtapa(lead.id, "En análisis");
    await anotarEnLead(lead.id, `Se creó el proyecto «${texto(d.nombre)}».`, autor);
  }
  if (estudio) await anotarProyecto(r.id, `Sale del estudio «${estudio.titulo}».`, autor);
  return r;
}

export async function leerSolar(id: number, conCuentas: boolean) {
  const db = await baseSolar();
  await db.run("INSERT OR IGNORE INTO fv_fichas (gestion_id) SELECT id FROM gestion WHERE id = ?", [id]);
  await cotizacionesAlDia();
  const [ficha, materiales, tramites, cotizaciones, proveedores] = await Promise.all([
    db.get<Ficha>("SELECT * FROM fv_fichas WHERE gestion_id = ?", [id]),
    db.all<Material[]>(`SELECT m.*, p.name proveedor FROM fv_materiales m LEFT JOIN acc_suppliers p ON p.id = m.proveedor_id WHERE m.gestion_id = ? ORDER BY m.id`, [id]),
    db.all<Tramite[]>("SELECT * FROM fv_tramites WHERE gestion_id = ? ORDER BY id", [id]),
    conCuentas ? db.all("SELECT q.id, q.number, q.status, q.total, q.currency, q.issue_date, q.expiry_date FROM fv_cotizaciones v JOIN acc_quotes q ON q.id = v.cotizacion_id WHERE v.gestion_id = ? ORDER BY q.id DESC", [id]) : [],
    db.all<{ id: number; name: string }[]>("SELECT id, name FROM acc_suppliers WHERE is_active = 1 ORDER BY name COLLATE NOCASE"),
  ]);
  if (!ficha) return null;
  const orden = Object.keys(GRUPOS);
  materiales.sort((a, b) => orden.indexOf(a.grupo) - orden.indexOf(b.grupo) || a.id - b.id);
  return { ficha, materiales, tramites, cotizaciones: cotizaciones.map((q: any) => ({ ...q, status: estadoCotizacion(q) })) as CotizacionDelProyecto[], proveedores, conCuentas };
}

/** Cumple un hito del cronograma, si sigue ahí con su nombre. */
async function cumplir(gestion: number, hito: string, autor: string) {
  const db = await baseSolar();
  const t = await db.get("SELECT id FROM gestion_tareas WHERE gestion_id = ? AND titulo = ? AND estado != 'hecha'", [gestion, hito]);
  if (t) await marcarTarea(t.id, "hecha", autor);
}

/** La cotización se aprueba en Contabilidad: aquí se refleja en el cronograma. */
export async function cotizacionesAlDia(): Promise<void> {
  const db = await baseSolar();
  const filas = await db.all("SELECT DISTINCT v.gestion_id id FROM fv_cotizaciones v JOIN acc_quotes q ON q.id = v.cotizacion_id JOIN gestion_tareas t ON t.gestion_id = v.gestion_id AND t.titulo = ? AND t.estado != 'hecha' WHERE q.status IN ('Aceptada', 'Convertida')", [HITO.cotizacion]);
  for (const f of filas) await cumplir(f.id, HITO.cotizacion, "Contabilidad");
}

const cual = async (id: number) => (await baseSolar()).get("SELECT id, tipo, empresa_id, nombre FROM gestion WHERE id = ?", [id]);

export async function guardarFicha(id: number, d: DatosFicha, autor: string): Promise<Hecho> {
  const g = await cual(id);
  if (!g || !esSolar(g.tipo)) return YA_NO;
  const nuevo: Record<string, string | number> = {};
  for (const c of TEXTOS) if (d[c] !== undefined) nuevo[c] = texto(d[c]);
  for (const c of NUMEROS) {
    if (d[c] === undefined) continue;
    const n = Number(d[c]);
    if (!Number.isFinite(n) || n < 0) return { error: "Hay una cifra mal escrita. Usa solo números, sin signo menos." };
    nuevo[c] = c === "paneles" || c === "garantia_meses" ? Math.round(n) : n;
  }
  if (Number(nuevo.utilidad_pct) > 300 || Number(nuevo.imprevistos_pct) > 100) return { error: "Revisa los porcentajes: están muy altos." };
  const campos = Object.keys(nuevo);
  if (!campos.length) return;
  const db = await baseSolar();
  await db.run(`UPDATE fv_fichas SET ${campos.map((c) => `${c} = ?`).join(", ")} WHERE gestion_id = ?`, [...Object.values(nuevo), id]);
  await anotarProyecto(id, campos.some((c) => c === "potencia_kwp" || c === "direccion") ? "Cambió la ficha del sistema." : "Cambió los costos del proyecto.", autor);
}

export type DatosMaterial = Partial<Pick<Material, "grupo" | "nombre" | "referencia" | "cantidad" | "unidad" | "costo" | "tax_id" | "proveedor_id" | "estado" | "llega" | "nota">>;

export async function guardarMaterial(gestion: number, id: number | null, d: DatosMaterial, autor: string): Promise<Hecho> {
  const db = await baseSolar();
  const antes = id ? await db.get<Material>("SELECT * FROM fv_materiales WHERE id = ? AND gestion_id = ?", [id, gestion]) : undefined;
  if (id ? !antes : !(await cual(gestion))) return YA_NO;
  const m = { grupo: "otros", unidad: "und", cantidad: 1, costo: 0, tax_id: "1", estado: "por_comprar", referencia: "", nota: "", ...antes, ...d };
  const nombre = texto(m.nombre, 160);
  if (!nombre) return { error: "Escribe qué material es." };
  if (!(m.grupo in GRUPOS) || !(m.estado in ESTADOS_MATERIAL)) return { error: "Elige el grupo y el estado." };
  const [cantidad, costo] = [Number(m.cantidad), Number(m.costo)];
  if (!(cantidad >= 0) || !(costo >= 0)) return { error: "La cantidad y el costo van solo en números." };
  const valores = [m.grupo, nombre, texto(m.referencia), cantidad, texto(m.unidad, 20) || "und", costo, ["", "1", "2", "3"].includes(String(m.tax_id)) ? String(m.tax_id) : "1", m.proveedor_id || null, m.estado, dia(m.llega), texto(m.nota, 1000)];
  if (id) await db.run("UPDATE fv_materiales SET grupo = ?, nombre = ?, referencia = ?, cantidad = ?, unidad = ?, costo = ?, tax_id = ?, proveedor_id = ?, estado = ?, llega = ?, nota = ? WHERE id = ?", [...valores, id]);
  else await db.run("INSERT INTO fv_materiales (grupo, nombre, referencia, cantidad, unidad, costo, tax_id, proveedor_id, estado, llega, nota, gestion_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", [...valores, gestion]);
  if (antes && antes.estado !== m.estado) {
    await anotarProyecto(gestion, `${nombre}: ${ESTADOS_MATERIAL[m.estado as keyof typeof ESTADOS_MATERIAL].toLowerCase()}.`, autor);
    const { faltan } = await db.get("SELECT COUNT(*) faltan FROM fv_materiales WHERE gestion_id = ? AND estado IN ('por_comprar', 'pedido')", [gestion]);
    if (!faltan) await cumplir(gestion, HITO.materiales, autor);
  }
}
export async function borrarMaterial(id: number): Promise<Hecho> {
  return (await (await baseSolar()).run("DELETE FROM fv_materiales WHERE id = ?", [id])).changes ? undefined : YA_NO;
}

export type DatosTramite = Partial<Pick<Tramite, "nombre" | "ante" | "estado" | "radicado" | "radicado_en" | "limite" | "enlace" | "nota">>;

export async function guardarTramite(gestion: number, id: number | null, d: DatosTramite, autor: string): Promise<Hecho> {
  const db = await baseSolar();
  const antes = id ? await db.get<Tramite>("SELECT * FROM fv_tramites WHERE id = ? AND gestion_id = ?", [id, gestion]) : undefined;
  if (id ? !antes : !(await cual(gestion))) return YA_NO;
  const t = { ante: "", estado: "pendiente", radicado: "", enlace: "", nota: "", ...antes, ...d };
  const nombre = texto(t.nombre, 160);
  if (!nombre) return { error: "Escribe qué trámite es." };
  if (!(t.estado in ESTADOS_TRAMITE)) return { error: "Elige el estado." };
  const enlace = texto(t.enlace, 500);
  if (enlace && !/^https?:\/\/\S+$/i.test(enlace)) return { error: "El enlace del documento empieza por https://" };
  const radicado_en = dia(t.radicado_en) ?? (t.estado === "radicado" && antes?.estado !== "radicado" ? hoy() : null);
  const valores = [nombre, texto(t.ante), t.estado, texto(t.radicado), radicado_en, dia(t.limite), enlace, texto(t.nota, 2000)];
  if (id) await db.run("UPDATE fv_tramites SET nombre = ?, ante = ?, estado = ?, radicado = ?, radicado_en = ?, limite = ?, enlace = ?, nota = ? WHERE id = ?", [...valores, id]);
  else await db.run("INSERT INTO fv_tramites (nombre, ante, estado, radicado, radicado_en, limite, enlace, nota, gestion_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", [...valores, gestion]);
  if (antes && antes.estado !== t.estado) {
    await anotarProyecto(gestion, `${nombre}: ${ESTADOS_TRAMITE[t.estado as keyof typeof ESTADOS_TRAMITE].toLowerCase()}.`, autor);
    const hito = t.estado === "aprobado" ? HITO[antes.clave as keyof typeof HITO] : undefined;
    if (hito) await cumplir(gestion, hito, autor);
  }
}
export async function borrarTramite(id: number): Promise<Hecho> {
  return (await (await baseSolar()).run("DELETE FROM fv_tramites WHERE id = ?", [id])).changes ? undefined : YA_NO;
}

/**
 * Pasa el presupuesto del proyecto a una cotización de Contabilidad, en borrador.
 *
 * Mientras siga en borrador se actualiza la misma; una que ya se envió no se toca, porque es lo que
 * el cliente tiene en la mano, y se hace otra.
 */
export async function cotizar(id: number, detallada: boolean, autor: string): Promise<Falla | { id: number }> {
  const g = await cual(id);
  const datos = g && esSolar(g.tipo) ? await leerSolar(id, true) : null;
  if (!datos) return YA_NO;
  if (!g.empresa_id) return { error: "Elige primero de qué cliente es el proyecto, en Editar." };
  const { ficha, materiales } = datos;
  const { sinCosto, costo } = presupuesto(ficha, materiales);
  if (sinCosto.length) return { error: `Falta la cantidad o el costo de: ${sinCosto.map((m) => m.nombre).slice(0, 4).join(", ")}${sinCosto.length > 4 ? ` y ${sinCosto.length - 4} más` : ""}.` };
  if (!costo) return { error: "Agrega los materiales o la mano de obra antes de cotizar." };
  const contable = await abrirContable(g.empresa_id);
  if ("error" in contable) return contable;

  const renglones = renglonesDe(ficha, materiales, detallada);
  const t = totales(renglones, 0);
  const borrador = datos.cotizaciones.find((q) => q.status === "Borrador");
  const notas = [ficha.potencia_kwp && `Sistema de ${ficha.potencia_kwp.toLocaleString("es-CO")} kWp`, ficha.paneles && `${ficha.paneles} paneles`, ficha.generacion_kwh && `genera cerca de ${ficha.generacion_kwh.toLocaleString("es-CO")} kWh al mes`, ficha.direccion && `se instala en ${[ficha.direccion, ficha.municipio].filter(Boolean).join(", ")}`].filter(Boolean).join(", ");
  const quote = await enTransaccion(async (conta) => {
    if (borrador) {
      const r = await conta.run("UPDATE acc_quotes SET client_id = ?, subtotal = ?, discount = 0, tax_total = ?, total = ?, notes = ?, version = COALESCE(version, 1) + 1 WHERE id = ? AND status = 'Borrador'", [contable.id, t.subtotal, t.tax_total, t.total, notas, borrador.id]);
      if (r.changes) {
        await guardarRenglones(conta, "cotizacion", borrador.id, renglones);
        return { id: borrador.id, number: borrador.number };
      }
    }
    const number = await siguienteNumero(conta, "acc_quotes", "COT");
    const { lastID } = await conta.run(
      "INSERT INTO acc_quotes (number, client_id, issue_date, expiry_date, currency, subtotal, discount, tax_total, total, status, notes, terms, lead_ref, version) VALUES (?, ?, ?, ?, 'COP', ?, 0, ?, ?, 'Borrador', ?, '', ?, 1)",
      [number, contable.id, hoy(), sumarDias(hoy(), 30), t.subtotal, t.tax_total, t.total, notas, ficha.lead_id ? `energy:${ficha.lead_id}` : null],
    );
    await guardarRenglones(conta, "cotizacion", lastID!, renglones);
    return { id: lastID!, number };
  });
  await (await baseSolar()).run("INSERT OR IGNORE INTO fv_cotizaciones (cotizacion_id, gestion_id) VALUES (?, ?)", [quote.id, id]);
  const actualizada = borrador?.id === quote.id;
  await anotar(actualizada ? "cotizacion_editada" : "cotizacion_creada", `${quote.number} por ${dinero(t.total, "COP")}, desde un proyecto`);
  await anotarProyecto(id, `Cotización ${quote.number} ${actualizada ? "actualizada" : "creada"} por ${dinero(t.total, "COP")}.`, autor);
  return { id: quote.id };
}
