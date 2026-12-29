import { estadoCotizacion, estadoFactura } from "@voltac/core/accounting/comun";
import { pendientes as facturasAbiertas } from "@voltac/core/accounting/informes";
import { esDia } from "@voltac/core/fechas";
import { etapaDe } from "@voltac/core/prospectos/etapas";
import { llano } from "@voltac/core/texto";
import { currentVertical } from "@voltac/core/vertical";
import { baseGestion } from "./base";
import { TONOS, dominioDe, type Empresa, type PersonaEmpresa } from "./comun";
import { listarProyectos, type Falla } from "./proyectos";

/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Una sola ficha por empresa.
 *
 * Antes había tres: el lead, el cliente de Contabilidad y quien escribía por correo. La ficha no
 * copia lo de los otros módulos: guarda con cuáles de sus registros se corresponde y los lee.
 */
type Hecho = Falla | undefined;
const YA_NO: Falla = { error: "Esa empresa ya no existe. Actualiza la página." };
const texto = (v: unknown, largo = 200) => String(v ?? "").trim().slice(0, largo);
const lista = (v: string): string[] => {
  try {
    const l = JSON.parse(v);
    return Array.isArray(l) ? l.map(String) : [];
  } catch {
    return [];
  }
};
const aEmpresa = (f: any): Empresa => ({ ...f, dominios: lista(f.dominios) });
/** «Metalprest S.A.S.» y «metalprest sas» son la misma. */
const raiz = (nombre: unknown) => llano(nombre).replace(/[.,]/g, "").replace(/\b(s ?a ?s|s ?a|ltda|e ?u|sociedad|inc|llc)\b/g, "").replace(/\s+/g, " ").trim();

let enCurso: Promise<void> | null = null;
/** Quien ya es cliente de esta marca en Contabilidad tiene ficha aquí; y un lead de esa empresa queda con ella. */
export function sincronizar(): Promise<void> {
  return (enCurso ??= traer().finally(() => void (enCurso = null)));
}
async function traer() {
  const db = await baseGestion();
  const sueltos = await db.all("SELECT id, name, email, COALESCE(marca, 'systems') marca FROM acc_clients WHERE is_active = 1 AND id NOT IN (SELECT contable_id FROM empresas WHERE contable_id IS NOT NULL)");
  if (sueltos.length) {
    const hay = await db.all("SELECT id, nombre, contable_id FROM empresas");
    for (const c of sueltos) {
      const suya = hay.find((e) => !e.contable_id && raiz(e.nombre) === raiz(c.name));
      if (suya) {
        await db.run("UPDATE OR IGNORE empresas SET contable_id = ? WHERE id = ?", [c.id, suya.id]);
        suya.contable_id = c.id;
      } else if (c.marca === currentVertical()) await crearFila({ nombre: c.name, dominios: [dominioDe(c.email)], contable_id: c.id });
    }
  }
  const leads = await db.all("SELECT id, company, email FROM quotes WHERE COALESCE(isDeleted, 0) = 0 AND id NOT IN (SELECT lead_id FROM empresa_leads)");
  if (!leads.length) return;
  const empresas = (await db.all("SELECT * FROM empresas")).map(aEmpresa);
  for (const l of leads) {
    const dominio = dominioDe(l.email);
    const suya = empresas.find((e) => (dominio && e.dominios.includes(dominio)) || (raiz(l.company) && raiz(l.company) === raiz(e.nombre)));
    if (suya) await db.run("INSERT OR IGNORE INTO empresa_leads (lead_id, empresa_id) VALUES (?, ?)", [l.id, suya.id]);
  }
}

async function crearFila(d: Partial<Empresa> & { nombre: string }): Promise<number> {
  const db = await baseGestion();
  const { n } = await db.get("SELECT COUNT(*) n FROM empresas");
  const tonos = Object.keys(TONOS);
  const { lastID } = await db.run("INSERT INTO empresas (nombre, nit, sector, ciudad, web, dominios, tono, notas, contable_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", [
    texto(d.nombre, 160), texto(d.nit), texto(d.sector), texto(d.ciudad), texto(d.web), JSON.stringify((d.dominios ?? []).filter(Boolean)), d.tono && d.tono in TONOS ? d.tono : tonos[n % tonos.length], texto(d.notas, 4000), d.contable_id ?? null,
  ]);
  return lastID!;
}

export interface EmpresaEnLista extends Empresa {
  personas: number;
  leads: number;
  proyectos: number;
  tickets: number;
  saldos: { currency: string; saldo: number }[];
}

export async function listarEmpresas(): Promise<EmpresaEnLista[]> {
  await sincronizar();
  const db = await baseGestion();
  const [filas, abiertas] = await Promise.all([
    db.all(`SELECT e.*,
      (SELECT COUNT(*) FROM empresa_personas p WHERE p.empresa_id = e.id) personas,
      (SELECT COUNT(*) FROM empresa_leads l JOIN quotes q ON q.id = l.lead_id WHERE l.empresa_id = e.id AND COALESCE(q.isDeleted, 0) = 0 AND q.stage NOT IN ('Ganado', 'Perdido')) leads,
      (SELECT COUNT(*) FROM gestion g WHERE g.empresa_id = e.id AND g.estado IN ('planeado', 'activo', 'pausado')) proyectos,
      (SELECT COUNT(*) FROM tickets k WHERE k.empresa_id = e.id AND k.estado != 'resuelto') tickets
      FROM empresas e ORDER BY e.archivada, e.nombre`),
    facturasAbiertas(db),
  ]);
  return filas.map((f) => {
    const saldos: Record<string, number> = {};
    for (const a of abiertas) if (a.type === "emitted" && a.third_party_id === f.contable_id && f.contable_id) saldos[a.currency] = (saldos[a.currency] ?? 0) + a.saldo;
    return { ...aEmpresa(f), personas: f.personas, leads: f.leads, proyectos: f.proyectos, tickets: f.tickets, saldos: Object.entries(saldos).map(([currency, saldo]) => ({ currency, saldo })) };
  });
}

/** Para los campos que eligen una empresa. */
export async function empresasCortas(): Promise<{ id: number; nombre: string; tono: string; dominios: string[] }[]> {
  await sincronizar();
  return (await (await baseGestion()).all("SELECT id, nombre, tono, dominios FROM empresas WHERE archivada = 0 ORDER BY nombre")).map((e) => ({ ...e, dominios: lista(e.dominios) }));
}

export interface Contable {
  id: number;
  name: string;
  document_number: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
}

export async function leerEmpresa(id: number, conCuentas: boolean) {
  await sincronizar();
  const db = await baseGestion();
  const fila = await db.get("SELECT * FROM empresas WHERE id = ?", [id]);
  if (!fila) return null;
  const empresa = aEmpresa(fila);
  const [personas, leads, sueltos, proyectos, tickets, contable, facturas, cotizaciones, abiertas] = await Promise.all([
    db.all<PersonaEmpresa[]>("SELECT id, nombre, cargo, correo, telefono FROM empresa_personas WHERE empresa_id = ? ORDER BY nombre", [id]),
    db.all("SELECT q.id, q.fullName, q.email, q.phone, q.stage, q.projectType, q.createdAt FROM empresa_leads l JOIN quotes q ON q.id = l.lead_id WHERE l.empresa_id = ? AND COALESCE(q.isDeleted, 0) = 0 ORDER BY q.id DESC", [id]),
    db.all("SELECT id, fullName, company FROM quotes WHERE COALESCE(isDeleted, 0) = 0 AND id NOT IN (SELECT lead_id FROM empresa_leads) ORDER BY id DESC LIMIT 200"),
    listarProyectos(id),
    db.all("SELECT id, titulo, estado, prioridad, limite, clase FROM tickets WHERE empresa_id = ? ORDER BY estado = 'resuelto', limite LIMIT 50", [id]),
    empresa.contable_id && conCuentas ? db.get<Contable>("SELECT id, name, document_number, email, phone, address FROM acc_clients WHERE id = ?", [empresa.contable_id]) : undefined,
    empresa.contable_id && conCuentas ? db.all("SELECT id, number, status, due_date, issue_date, total, currency FROM acc_invoices WHERE type = 'emitted' AND third_party_id = ? ORDER BY issue_date DESC, id DESC LIMIT 20", [empresa.contable_id]) : [],
    empresa.contable_id && conCuentas ? db.all("SELECT id, number, status, expiry_date, issue_date, total, currency FROM acc_quotes WHERE client_id = ? ORDER BY issue_date DESC, id DESC LIMIT 20", [empresa.contable_id]) : [],
    empresa.contable_id && conCuentas ? facturasAbiertas(db) : [],
  ]);
  return {
    empresa,
    personas,
    leads: leads.map((l) => ({ ...l, stage: etapaDe(l.stage) })) as { id: number; fullName: string; email: string | null; phone: string | null; stage: string; projectType: string | null; createdAt: string }[],
    sueltos: sueltos as { id: number; fullName: string; company: string | null }[],
    proyectos,
    tickets: tickets as { id: number; titulo: string; estado: string; prioridad: string; limite: string | null; clase: string }[],
    contable: contable ?? null,
    facturas: facturas.map((f) => ({ ...f, status: estadoFactura(f) })) as Documento[],
    cotizaciones: cotizaciones.map((q) => ({ ...q, status: estadoCotizacion(q) })) as Documento[],
    porCobrar: abiertas.filter((a) => a.type === "emitted" && a.third_party_id === empresa.contable_id).map((a) => ({ currency: a.currency as string, saldo: a.saldo as number, dias: a.dias as number })),
  };
}
export interface Documento {
  id: number;
  number: string;
  status: string;
  issue_date: string;
  total: number;
  currency: string;
}

export type DatosEmpresa = Partial<Record<"nombre" | "nit" | "sector" | "ciudad" | "web" | "dominios" | "tono" | "notas" | "siguiente" | "siguiente_en", string>>;

/** «empresa.com, otra.co» o direcciones completas: se queda con los dominios. */
const aDominios = (v: string) => [...new Set(v.split(/[\s,;]+/).map((d) => d.trim().toLowerCase().replace(/^https?:\/\/(www\.)?/, "").replace(/\/.*$/, "").replace(/^.*@/, "")).filter((d) => dominioDe(`x@${d}`)))];

export async function guardarEmpresa(id: number | null, d: DatosEmpresa): Promise<Falla | { id: number }> {
  const db = await baseGestion();
  if (!id || d.nombre !== undefined) {
    if (texto(d.nombre).length < 2) return { error: "Escribe el nombre de la empresa." };
    const otra = (await db.all("SELECT id, nombre, archivada FROM empresas")).find((e) => e.id !== id && raiz(e.nombre) === raiz(d.nombre));
    if (otra) return { error: `Ya existe «${otra.nombre}»${otra.archivada ? ", entre las archivadas" : ""}.` };
  }
  if (d.siguiente_en && !esDia(d.siguiente_en)) return { error: "Esa fecha no es válida." };
  if (!id) return { id: await crearFila({ nombre: d.nombre!, nit: d.nit, sector: d.sector, ciudad: d.ciudad, web: d.web, dominios: aDominios(d.dominios || d.web || ""), tono: d.tono, notas: d.notas }) };
  const nuevo: Record<string, unknown> = {};
  for (const c of ["nombre", "nit", "sector", "ciudad", "web", "siguiente"] as const) if (d[c] !== undefined) nuevo[c] = texto(d[c]);
  if (d.notas !== undefined) nuevo.notas = texto(d.notas, 4000);
  if (d.tono && d.tono in TONOS) nuevo.tono = d.tono;
  if (d.dominios !== undefined) nuevo.dominios = JSON.stringify(aDominios(d.dominios));
  if (d.siguiente_en !== undefined) nuevo.siguiente_en = d.siguiente_en || null;
  const campos = Object.keys(nuevo);
  if (!campos.length) return { id };
  const { changes } = await db.run(`UPDATE empresas SET ${campos.map((c) => `${c} = ?`).join(", ")} WHERE id = ?`, [...campos.map((c) => nuevo[c]), id]);
  return changes ? { id } : YA_NO;
}

export async function archivarEmpresa(id: number, si: boolean): Promise<Hecho> {
  return (await (await baseGestion()).run("UPDATE empresas SET archivada = ? WHERE id = ?", [si ? 1 : 0, id])).changes ? undefined : YA_NO;
}

export async function guardarPersona(empresa: number, d: Partial<PersonaEmpresa>): Promise<Hecho> {
  const nombre = texto(d.nombre, 120);
  const correo = texto(d.correo).toLowerCase();
  if (!nombre) return { error: "Escribe el nombre." };
  if (correo && !/^\S+@\S+\.\S+$/.test(correo)) return { error: "El correo no está bien escrito." };
  const db = await baseGestion();
  const fila = await db.get("SELECT dominios FROM empresas WHERE id = ?", [empresa]);
  if (!fila) return YA_NO;
  const valores = [nombre, texto(d.cargo), correo, texto(d.telefono), empresa];
  if (d.id) await db.run("UPDATE empresa_personas SET nombre = ?, cargo = ?, correo = ?, telefono = ? WHERE empresa_id = ? AND id = ?", [...valores, d.id]);
  else await db.run("INSERT INTO empresa_personas (nombre, cargo, correo, telefono, empresa_id) VALUES (?, ?, ?, ?, ?)", valores);
  // Con el primer correo de la empresa ya se sabe de dónde escriben.
  const dominio = dominioDe(correo);
  if (dominio && !lista(fila.dominios).length) await db.run("UPDATE empresas SET dominios = ? WHERE id = ?", [JSON.stringify([dominio]), empresa]);
}
export async function borrarPersona(id: number): Promise<void> {
  await (await baseGestion()).run("DELETE FROM empresa_personas WHERE id = ?", [id]);
}

export async function ponerLead(lead: number, empresa: number | null): Promise<Hecho> {
  const db = await baseGestion();
  if (!empresa) {
    await db.run("DELETE FROM empresa_leads WHERE lead_id = ?", [lead]);
    return;
  }
  if (!(await db.get("SELECT 1 FROM empresas WHERE id = ?", [empresa]))) return YA_NO;
  await db.run("INSERT INTO empresa_leads (lead_id, empresa_id) VALUES (?, ?) ON CONFLICT(lead_id) DO UPDATE SET empresa_id = excluded.empresa_id", [lead, empresa]);
}

/** El lead pasa a tener empresa: la que ya existe con ese nombre o dominio, o una nueva con sus datos. */
export async function empresaDelLead(lead: number): Promise<Falla | { id: number }> {
  await sincronizar();
  const db = await baseGestion();
  const ya = await db.get("SELECT empresa_id id FROM empresa_leads WHERE lead_id = ?", [lead]);
  if (ya) return ya;
  const l = await db.get("SELECT fullName, company, email, phone FROM quotes WHERE id = ? AND COALESCE(isDeleted, 0) = 0", [lead]);
  if (!l) return { error: "Ese lead ya no está." };
  const nombre = texto(l.company) || texto(l.fullName);
  // Si ya hay una ficha con ese nombre, el lead es de ella: no se crea otra ni se frena el proceso.
  const hay = (await db.all("SELECT id, nombre FROM empresas WHERE archivada = 0")).find((e) => raiz(e.nombre) === raiz(nombre));
  const r = hay ? { id: hay.id as number } : await guardarEmpresa(null, { nombre, dominios: l.email ?? "" });
  if ("error" in r) return r;
  await ponerLead(lead, r.id);
  const correo = l.email?.includes("@") ? l.email : "";
  const esta = hay && (await db.all("SELECT nombre, correo FROM empresa_personas WHERE empresa_id = ?", [hay.id])).some((p) => raiz(p.nombre) === raiz(l.fullName) || (correo && p.correo?.toLowerCase() === correo.toLowerCase()));
  if (!esta) await guardarPersona(r.id, { nombre: l.fullName, correo, telefono: l.phone ?? "" });
  return r;
}

/** Crea su ficha contable con lo que ya se sabe, para poder cotizarle. */
export async function abrirContable(id: number): Promise<Falla | { id: number }> {
  const db = await baseGestion();
  const e = await db.get("SELECT * FROM empresas WHERE id = ?", [id]);
  if (!e) return YA_NO;
  if (e.contable_id) return { id: e.contable_id };
  const p = await db.get("SELECT correo, telefono FROM empresa_personas WHERE empresa_id = ? ORDER BY correo = '', id LIMIT 1", [id]);
  const { lastID } = await db.run("INSERT INTO acc_clients (name, document_type, document_number, email, phone, address, marca) VALUES (?, 'NIT', ?, ?, ?, ?, ?)", [e.nombre, e.nit, p?.correo ?? "", p?.telefono ?? "", e.ciudad, currentVertical()]);
  await db.run("UPDATE empresas SET contable_id = ? WHERE id = ?", [lastID, id]);
  return { id: lastID! };
}

/** De quién es una dirección de correo, si se sabe. */
export async function empresaDeCorreo(correo: string): Promise<number | null> {
  const db = await baseGestion();
  const p = await db.get("SELECT empresa_id id FROM empresa_personas WHERE correo = ? AND correo != '' LIMIT 1", [correo.trim()]);
  if (p) return p.id;
  const dominio = dominioDe(correo);
  if (!dominio) return null;
  return (await db.all("SELECT id, dominios FROM empresas WHERE archivada = 0")).find((e) => lista(e.dominios).includes(dominio))?.id ?? null;
}
