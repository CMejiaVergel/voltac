"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ExternalLink, FileSignature, Pencil, Plus, Receipt, Trash2 } from "lucide-react";
import { COLOR_ESTADO as COLOR_CUENTA, IMPUESTOS, dinero, totales, verEstado } from "@voltac/core/accounting/comun";
import { avisar, confirmar } from "@voltac/core/dialogos";
import { diasHasta, verDia } from "@voltac/core/fechas";
import { CAMPO, Campo, PieFormulario, Ventana } from "@voltac/core/piezas";
import { SOLAR, verSolar } from "@voltac/core/prospectos/comun";
import { cn } from "@voltac/core/utils";
import { borrarMaterial, borrarTramite, cotizar, guardarFicha, guardarMaterial, guardarTramite } from "./acciones";
import { COLOR_SOLAR, ESTADOS_MATERIAL, ESTADOS_TRAMITE, GRUPOS, UNIDADES, costoDe, presupuesto, renglonesDe, type EstadoMaterial, type EstadoTramite, type Ficha, type Grupo, type Material, type Tramite } from "./comun";
import type { leerSolar } from "./datos";
import "./solar.css";

export type DatosSolar = NonNullable<Awaited<ReturnType<typeof leerSolar>>>;
type Cambio = React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>;
const PRINCIPAL = "inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-white disabled:opacity-60";
const CHIP = "whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium not-italic";
const cop = (n: number) => dinero(n, "COP");
const cifra = (n: number, unidad: string) => (n ? `${n.toLocaleString("es-CO", { maximumFractionDigits: 2 })} ${unidad}` : "");
const SIN_RED = { error: "No hay conexión. Intenta de nuevo." };

/** Guarda lo de una ventana y la cierra; si algo falla, lo deja escrito en ella. */
function useGuardar(alCerrar: () => void) {
  const [error, setError] = React.useState("");
  const [guardando, setGuardando] = React.useState(false);
  const guardar = async (trabajo: Promise<{ error?: string }>, dicho = "Guardado.") => {
    setGuardando(true);
    const r = await trabajo.catch(() => SIN_RED);
    setGuardando(false);
    if (r.error) return setError(r.error);
    avisar(dicho);
    alCerrar();
  };
  return { error, guardando, guardar };
}

/* ── Sistema ───────────────────────────────────────────────────────────── */

export function Sistema({ ficha: f, tipo }: { ficha: Ficha; tipo: string }) {
  const [editar, setEditar] = React.useState(false);
  const conRed = tipo !== "fv_aislado";
  const grupos: [string, [string, React.ReactNode][]][] = [
    ["Equipos", [["Potencia", cifra(f.potencia_kwp, "kWp")], ["Paneles", f.paneles ? `${f.paneles}${f.panel_wp ? ` de ${f.panel_wp} W` : ""}` : ""], ["Inversor", f.inversor], ...(tipo === "fv_red" ? [] : [["Baterías", cifra(f.bateria_kwh, "kWh")] as [string, string]]), ["Estructura", f.estructura], ["Monitoreo", f.monitoreo]]],
    ["Sitio", [["Dirección", f.direccion], ["Municipio", f.municipio], ["Cubierta", f.techo], ["Área que ocupa", cifra(f.area_m2, "m²")]]],
    ["Energía", [["Consumo", cifra(f.consumo_kwh, "kWh al mes")], ["Generación esperada", cifra(f.generacion_kwh, "kWh al mes")], ...(conRed ? [["Operador de red", f.operador], ["Cuenta o NIC", f.cuenta], ["Acometida", verSolar("gridType", f.acometida)]] as [string, string][] : [])]],
    ["Después de entregar", [["Garantía de la instalación", f.garantia_meses ? `${f.garantia_meses} meses` : ""]]],
  ];
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setEditar(true)} className={PRINCIPAL}><Pencil size={17} /> Editar la ficha</button>
        {f.lead_id && <Link href={`/admin/leads?id=${f.lead_id}`} className="ges-suelto">Ver el lead del que salió</Link>}
      </div>
      <div className="sol-ficha">
        {grupos.map(([titulo, filas]) => (
          <section key={titulo} className="ges-caja">
            <header><h2>{titulo}</h2></header>
            <dl className="ges-datos">{filas.map(([k, v]) => <React.Fragment key={k}><dt>{k}</dt><dd className={v ? undefined : "sol-falta"}>{v || "Falta"}</dd></React.Fragment>)}</dl>
          </section>
        ))}
      </div>
      {editar && <FormularioFicha ficha={f} tipo={tipo} alCerrar={() => setEditar(false)} />}
    </>
  );
}

function FormularioFicha({ ficha, tipo, alCerrar }: { ficha: Ficha; tipo: string; alCerrar: () => void }) {
  const n = (v: number) => (v ? String(v) : "");
  const [inicio] = React.useState(() => ({
    potencia_kwp: n(ficha.potencia_kwp), paneles: n(ficha.paneles), panel_wp: n(ficha.panel_wp), inversor: ficha.inversor, bateria_kwh: n(ficha.bateria_kwh), estructura: ficha.estructura, monitoreo: ficha.monitoreo,
    direccion: ficha.direccion, municipio: ficha.municipio, techo: ficha.techo, area_m2: n(ficha.area_m2), consumo_kwh: n(ficha.consumo_kwh), generacion_kwh: n(ficha.generacion_kwh), operador: ficha.operador, cuenta: ficha.cuenta, acometida: ficha.acometida, garantia_meses: n(ficha.garantia_meses),
  }));
  const [f, setF] = React.useState(inicio);
  const { error, guardando, guardar } = useGuardar(alCerrar);
  const pon = (c: keyof typeof f) => (e: Cambio) => setF({ ...f, [c]: e.target.value });
  const num = (rotulo: string, c: keyof typeof f) => <Campo rotulo={rotulo}><input type="number" min={0} step="any" inputMode="decimal" value={f[c]} onChange={pon(c)} className={CAMPO} /></Campo>;
  const txt = (rotulo: string, c: keyof typeof f, pista?: string) => <Campo rotulo={rotulo}><input value={f[c]} onChange={pon(c)} placeholder={pista} className={CAMPO} /></Campo>;
  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    const { potencia_kwp, paneles, panel_wp, bateria_kwh, area_m2, consumo_kwh, generacion_kwh, garantia_meses, ...textos } = f;
    const numeros = Object.fromEntries(Object.entries({ potencia_kwp, paneles, panel_wp, bateria_kwh, area_m2, consumo_kwh, generacion_kwh, garantia_meses }).map(([k, v]) => [k, Number(v) || 0]));
    void guardar(guardarFicha(ficha.gestion_id, { ...textos, ...numeros }));
  };
  return (
    <Ventana titulo="Ficha del sistema" cambios={JSON.stringify(f) !== JSON.stringify(inicio)} ancho="max-w-2xl" alCerrar={alCerrar}>
      <form onSubmit={enviar}>
        <div className="pnl-hoja-cuerpo grid grid-cols-2 gap-4 p-6">
          {num("Potencia (kWp)", "potencia_kwp")}
          {num("Cantidad de paneles", "paneles")}
          {num("Potencia de cada panel (W)", "panel_wp")}
          {txt("Inversor", "inversor", "Marca, modelo y potencia")}
          {tipo !== "fv_red" && num("Baterías (kWh)", "bateria_kwh")}
          {txt("Estructura", "estructura")}
          {txt("Monitoreo", "monitoreo", "Aplicación o equipo")}
          {txt("Dirección", "direccion")}
          {txt("Municipio", "municipio")}
          {txt("Cubierta", "techo", "Teja, losa, suelo…")}
          {num("Área que ocupa (m²)", "area_m2")}
          {num("Consumo al mes (kWh)", "consumo_kwh")}
          {num("Generación esperada al mes (kWh)", "generacion_kwh")}
          {tipo !== "fv_aislado" && (
            <>
              {txt("Operador de red", "operador")}
              {txt("Cuenta o NIC", "cuenta", "Está en la factura de energía")}
              <Campo rotulo="Acometida"><select value={f.acometida} onChange={pon("acometida")} className={CAMPO}><option value="">Sin dato</option>{Object.entries(SOLAR.gridType).map(([id, x]) => <option key={id} value={id}>{x}</option>)}</select></Campo>
            </>
          )}
          {num("Garantía de la instalación (meses)", "garantia_meses")}
        </div>
        <PieFormulario guardando={guardando} texto="Guardar" error={error} />
      </form>
    </Ventana>
  );
}

/* ── Materiales ────────────────────────────────────────────────────────── */

export function Materiales({ gestion, materiales, proveedores, conCuentas }: { gestion: number; materiales: Material[]; proveedores: DatosSolar["proveedores"]; conCuentas: boolean }) {
  const [ventana, setVentana] = React.useState<{ material?: Material } | null>(null);
  const [ver, setVer] = React.useState<"" | EstadoMaterial>("");
  const visibles = materiales.filter((m) => !ver || m.estado === ver);
  const pasar = async (m: Material, estado: string) => {
    const { error } = await guardarMaterial(gestion, m.id, { estado: estado as EstadoMaterial }).catch(() => SIN_RED);
    avisar(error ?? `${m.nombre}: ${ESTADOS_MATERIAL[estado as EstadoMaterial].toLowerCase()}.`, error ? "mal" : "bien");
  };
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setVentana({})} className={PRINCIPAL}><Plus size={18} /> Material</button>
        {conCuentas && <Link href="/admin/accounting/facturacion?tipo=received" className="ges-suelto"><Receipt size={17} /> Registrar una compra</Link>}
        <select aria-label="Qué materiales" value={ver} onChange={(e) => setVer(e.target.value as EstadoMaterial)} className="min-h-11 rounded-lg border border-border bg-background px-3 text-sm">
          <option value="">Todos ({materiales.length})</option>
          {Object.entries(ESTADOS_MATERIAL).map(([id, n]) => <option key={id} value={id}>{n} ({materiales.filter((m) => m.estado === id).length})</option>)}
        </select>
      </div>
      <div className="pnl-marco overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
        <table className="pnl-tabla w-full text-left text-sm">
          <thead className="border-b border-border text-xs font-medium text-muted-foreground"><tr><th className="p-4">Material</th><th className="p-4">Cantidad</th><th className="p-4">Costo unitario</th><th className="p-4">Costo total</th><th className="p-4">Proveedor</th><th className="p-4">Estado</th></tr></thead>
          <tbody className="divide-y divide-border">
            {visibles.length === 0 && <tr><td colSpan={6} className="px-6 py-14 text-center text-muted-foreground">{materiales.length ? "No hay materiales en ese estado." : "Agrega lo que hay que comprar para este proyecto."}</td></tr>}
            {visibles.map((m) => {
              const tarde = m.estado === "pedido" && m.llega && diasHasta(m.llega) < 0;
              return (
                <tr key={m.id}>
                  <td data-rol="titulo" className="p-4"><button type="button" onClick={() => setVentana({ material: m })} className="text-left font-semibold hover:underline">{m.nombre}<span className="block text-sm font-normal text-muted-foreground">{[GRUPOS[m.grupo], m.referencia].filter(Boolean).join(" · ")}</span></button></td>
                  <td data-t="Cantidad" className="p-4 tabular-nums">{m.cantidad ? `${m.cantidad.toLocaleString("es-CO")} ${m.unidad}` : <span className="text-red-700">Falta</span>}</td>
                  <td data-t="Costo unitario" className="p-4 tabular-nums">{m.costo ? cop(m.costo) : <span className="text-red-700">Falta</span>}</td>
                  <td data-t="Costo total" className="p-4 font-semibold tabular-nums">{m.costo && m.cantidad ? cop(costoDe(m)) : "—"}</td>
                  <td data-t="Proveedor" className="p-4">{m.proveedor ?? "Sin elegir"}{m.llega && (m.estado === "pedido" || m.estado === "por_comprar") && <span className={cn("block text-sm", tarde ? "font-semibold text-red-700" : "text-muted-foreground")}>{tarde ? "Debía llegar" : "Llega"} el {verDia(m.llega, { day: "numeric", month: "short" })}</span>}</td>
                  <td data-rol="ancho" className="p-4"><select aria-label={`Estado de ${m.nombre}`} value={m.estado} onChange={(e) => void pasar(m, e.target.value)} className={cn("rounded-lg border px-2 py-1.5 text-sm font-semibold", COLOR_SOLAR[m.estado])}>{Object.entries(ESTADOS_MATERIAL).map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {ventana && <FormularioMaterial gestion={gestion} material={ventana.material} proveedores={proveedores} alCerrar={() => setVentana(null)} />}
    </>
  );
}

function FormularioMaterial({ gestion, material: m, proveedores, alCerrar }: { gestion: number; material?: Material; proveedores: DatosSolar["proveedores"]; alCerrar: () => void }) {
  const [inicio] = React.useState(() => ({ grupo: (m?.grupo ?? "electrico") as Grupo, nombre: m?.nombre ?? "", referencia: m?.referencia ?? "", cantidad: String(m?.cantidad || (m ? "" : 1)), unidad: m?.unidad ?? "und", costo: m?.costo ? String(m.costo) : "", tax_id: m?.tax_id ?? "1", proveedor_id: String(m?.proveedor_id ?? ""), estado: (m?.estado ?? "por_comprar") as EstadoMaterial, llega: m?.llega ?? "", nota: m?.nota ?? "" }));
  const [f, setF] = React.useState(inicio);
  const { error, guardando, guardar } = useGuardar(alCerrar);
  const pon = (c: keyof typeof f) => (e: Cambio) => setF({ ...f, [c]: e.target.value });
  const borrar = async () => {
    if (await confirmar({ titulo: `¿Quitar «${m!.nombre}»?`, aceptar: "Quitar", peligro: true })) await guardar(borrarMaterial(m!.id), "Quitado.");
  };
  return (
    <Ventana titulo={m ? "Editar material" : "Agregar material"} cambios={JSON.stringify(f) !== JSON.stringify(inicio)} ancho="max-w-xl" alCerrar={alCerrar}>
      <form onSubmit={(e) => { e.preventDefault(); void guardar(guardarMaterial(gestion, m?.id ?? null, { ...f, cantidad: Number(f.cantidad), costo: Number(f.costo), proveedor_id: Number(f.proveedor_id) || null })); }}>
        <div className="pnl-hoja-cuerpo grid grid-cols-2 gap-4 p-6">
          <Campo rotulo="Material" className="col-span-2"><input value={f.nombre} onChange={pon("nombre")} className={CAMPO} /></Campo>
          <Campo rotulo="Grupo"><select value={f.grupo} onChange={pon("grupo")} className={CAMPO}>{Object.entries(GRUPOS).map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></Campo>
          <Campo rotulo="Marca y referencia"><input value={f.referencia} onChange={pon("referencia")} className={CAMPO} /></Campo>
          <Campo rotulo="Cantidad"><input type="number" min={0} step="any" inputMode="decimal" value={f.cantidad} onChange={pon("cantidad")} className={CAMPO} /></Campo>
          <Campo rotulo="Unidad"><select value={f.unidad} onChange={pon("unidad")} className={CAMPO}>{[...new Set([...UNIDADES, f.unidad])].map((u) => <option key={u}>{u}</option>)}</select></Campo>
          <Campo rotulo="Costo de cada uno, sin IVA"><input type="number" min={0} step="any" inputMode="decimal" value={f.costo} onChange={pon("costo")} className={CAMPO} /></Campo>
          <Campo rotulo="Impuesto al venderlo"><select value={f.tax_id} onChange={pon("tax_id")} className={CAMPO}>{IMPUESTOS.map((i) => <option key={i.id} value={i.id}>{i.nombre}</option>)}</select></Campo>
          <Campo rotulo="Proveedor"><select value={f.proveedor_id} onChange={pon("proveedor_id")} className={CAMPO}><option value="">Sin elegir</option>{proveedores.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Campo>
          <Campo rotulo="Cuándo llega"><input type="date" value={f.llega} onChange={pon("llega")} className={CAMPO} /></Campo>
          <Campo rotulo="Estado" className="col-span-2"><select value={f.estado} onChange={pon("estado")} className={CAMPO}>{Object.entries(ESTADOS_MATERIAL).map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></Campo>
          <Campo rotulo="Nota" className="col-span-2"><textarea rows={2} value={f.nota} onChange={pon("nota")} className={CAMPO} /></Campo>
        </div>
        <PieFormulario guardando={guardando} texto="Guardar" error={error} extra={m && <button type="button" onClick={() => void borrar()} className="flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-destructive"><Trash2 size={16} /> Quitar</button>} />
      </form>
    </Ventana>
  );
}

/* ── Cotización ────────────────────────────────────────────────────────── */

export function Cotizacion({ ficha, materiales, cotizaciones, conCuentas }: Pick<DatosSolar, "ficha" | "materiales" | "cotizaciones" | "conCuentas">) {
  const router = useRouter();
  const [detallada, setDetallada] = React.useState(false);
  const [costos, setCostos] = React.useState(false);
  const [ocupado, setOcupado] = React.useState(false);
  const p = presupuesto(ficha, materiales);
  const renglones = renglonesDe(ficha, materiales, detallada);
  const t = totales(renglones, 0);
  const borrador = cotizaciones.find((q) => q.status === "Borrador");

  const crear = async () => {
    setOcupado(true);
    const r = await cotizar(ficha.gestion_id, detallada).catch(() => ({ ...SIN_RED, id: undefined }));
    setOcupado(false);
    if (r.error) return avisar(r.error, "mal");
    router.push(`/admin/accounting/cotizaciones?cotizacion=${r.id}`);
  };
  return (
    <div className="sol-cotiza">
      <section className="ges-caja">
        <header><h2>Lo que cuesta</h2><button type="button" onClick={() => setCostos(true)}><Pencil size={17} /> Cambiar</button></header>
        <dl className="sol-cuentas">
          <dt>Materiales</dt><dd>{cop(p.materiales)}</dd>
          <dt>Instalación y mano de obra</dt><dd>{cop(ficha.mano_obra)}</dd>
          <dt>Ingeniería, trámites y legalización</dt><dd>{cop(ficha.ingenieria)}</dd>
          <dt>Transporte</dt><dd>{cop(ficha.transporte)}</dd>
          <dt>Imprevistos, {ficha.imprevistos_pct.toLocaleString("es-CO")}%</dt><dd>{cop(p.imprevistos)}</dd>
          <dt>Utilidad, {ficha.utilidad_pct.toLocaleString("es-CO")}%</dt><dd>{cop(p.utilidad)}</dd>
        </dl>
        {p.comprado > 0 && <p>Ya hay {cop(p.comprado)} en materiales pedidos o recibidos.</p>}
        {ficha.estimado > 0 && <p>El estudio había calculado {cop(ficha.estimado)} sin IVA, con precios de referencia del mercado y no de Voltac.</p>}
      </section>

      <section className="ges-caja">
        <header><h2>Lo que se cobra</h2></header>
        <div className="pnl-segmentos flex overflow-hidden rounded-lg border border-border">
          {([[false, "Por capítulos"], [true, "Material por material"]] as const).map(([v, n]) => <button key={n} type="button" aria-pressed={detallada === v} onClick={() => setDetallada(v)} className={cn("px-4 py-2 text-sm font-medium", detallada === v ? "bg-secondary text-white" : "text-muted-foreground")}>{n}</button>)}
        </div>
        <ul className="sol-renglones">{renglones.map((r, i) => <li key={i}><span>{detallada && r.quantity !== 1 ? `${r.quantity.toLocaleString("es-CO")} × ` : ""}{r.description}</span><b>{cop(Number(r.unit_price) * Number(r.quantity))}</b></li>)}</ul>
        <dl className="sol-cuentas">
          <dt>Subtotal</dt><dd>{cop(t.subtotal)}</dd>
          <dt>IVA</dt><dd>{cop(t.tax_total)}</dd>
          <dt className="sol-total">Total</dt><dd className="sol-total">{cop(t.total)}</dd>
        </dl>
        {p.sinCosto.length > 0 && <p className="sol-aviso">Falta la cantidad o el costo de {p.sinCosto.length === 1 ? "un material" : `${p.sinCosto.length} materiales`}. Complétalos en Materiales para poder cotizar.</p>}
        {conCuentas && <button type="button" disabled={ocupado || p.sinCosto.length > 0 || !p.costo} onClick={() => void crear()} className={cn(PRINCIPAL, "mt-4")}><FileSignature size={17} /> {borrador ? `Actualizar ${borrador.number}` : "Crear la cotización"}</button>}
      </section>

      {conCuentas && (
        <section className="ges-caja sol-ancha">
          <header><h2>Cotizaciones de este proyecto</h2></header>
          {cotizaciones.length === 0 && <p>Todavía no hay. Al crearla queda como borrador en Contabilidad; desde ahí se revisa, se descarga en PDF y se envía. Cuando el cliente la acepte, el cronograma se marca solo.</p>}
          {cotizaciones.map((q) => (
            <Link key={q.id} href={`/admin/accounting/cotizaciones?cotizacion=${q.id}`}>
              <span><b>{q.number}</b><small>{verDia(q.issue_date)}, vence el {verDia(q.expiry_date)}</small></span>
              <b className="tabular-nums">{dinero(q.total, q.currency)}</b>
              <i className={cn(CHIP, COLOR_CUENTA[q.status])}>{verEstado(q.status)}</i>
            </Link>
          ))}
        </section>
      )}
      {costos && <FormularioCostos ficha={ficha} alCerrar={() => setCostos(false)} />}
    </div>
  );
}

const COSTOS = [["mano_obra", "Instalación y mano de obra"], ["ingenieria", "Ingeniería, trámites y legalización"], ["transporte", "Transporte de equipos y personal"], ["imprevistos_pct", "Imprevistos (%)"], ["utilidad_pct", "Utilidad sobre el costo (%)"]] as const;
function FormularioCostos({ ficha, alCerrar }: { ficha: Ficha; alCerrar: () => void }) {
  const [inicio] = React.useState(() => Object.fromEntries(COSTOS.map(([c]) => [c, ficha[c] ? String(ficha[c]) : ""])) as Record<(typeof COSTOS)[number][0], string>);
  const [f, setF] = React.useState(inicio);
  const { error, guardando, guardar } = useGuardar(alCerrar);
  return (
    <Ventana titulo="Costos del proyecto" detalle="Los materiales se cuentan aparte, con su lista." cambios={JSON.stringify(f) !== JSON.stringify(inicio)} ancho="max-w-md" alCerrar={alCerrar}>
      <form onSubmit={(e) => { e.preventDefault(); void guardar(guardarFicha(ficha.gestion_id, Object.fromEntries(COSTOS.map(([c]) => [c, Number(f[c]) || 0])))); }}>
        <div className="pnl-hoja-cuerpo grid gap-4 p-6">
          {COSTOS.map(([c, n]) => <Campo key={c} rotulo={n}><input type="number" min={0} step="any" inputMode="decimal" value={f[c]} onChange={(e) => setF({ ...f, [c]: e.target.value })} className={CAMPO} /></Campo>)}
        </div>
        <PieFormulario guardando={guardando} texto="Guardar" error={error} />
      </form>
    </Ventana>
  );
}

/* ── Trámites ──────────────────────────────────────────────────────────── */

export function Tramites({ gestion, tramites }: { gestion: number; tramites: Tramite[] }) {
  const [ventana, setVentana] = React.useState<{ tramite?: Tramite } | null>(null);
  const pasar = async (t: Tramite, estado: string) => {
    const { error } = await guardarTramite(gestion, t.id, { estado: estado as EstadoTramite }).catch(() => SIN_RED);
    avisar(error ?? `${t.nombre}: ${ESTADOS_TRAMITE[estado as EstadoTramite].toLowerCase()}.`, error ? "mal" : "bien");
  };
  return (
    <>
      <button type="button" onClick={() => setVentana({})} className={PRINCIPAL}><Plus size={18} /> Trámite</button>
      {tramites.length === 0 && <div className="ges-vacio"><h2>No hay trámites</h2><p>Agrega los permisos y certificados que haya que gestionar.</p></div>}
      <ul className="sol-tramites">
        {tramites.map((t) => {
          const abierto = !["aprobado", "no_aplica"].includes(t.estado);
          const tarde = abierto && t.limite && diasHasta(t.limite) < 0;
          return (
            <li key={t.id} data-listo={!abierto || undefined}>
              <button type="button" onClick={() => setVentana({ tramite: t })}>
                <b>{t.nombre}</b>
                <small>{[t.ante, t.radicado && `radicado ${t.radicado}`, t.radicado_en && `enviado el ${verDia(t.radicado_en, { day: "numeric", month: "short" })}`].filter(Boolean).join(" · ")}</small>
                {abierto && t.limite && <small className={tarde ? "font-semibold text-red-700" : undefined}>{tarde ? "Se esperaba" : "Se espera"} para el {verDia(t.limite, { day: "numeric", month: "long" })}</small>}
                {abierto && t.nota && <span>{t.nota}</span>}
              </button>
              {t.enlace && <a href={t.enlace} target="_blank" rel="noreferrer" className="ges-icono" aria-label={`Abrir el documento de ${t.nombre}`} title="Abrir el documento"><ExternalLink size={18} /></a>}
              <select aria-label={`Estado de ${t.nombre}`} value={t.estado} onChange={(e) => void pasar(t, e.target.value)} className={cn("rounded-lg border px-2 py-1.5 text-sm font-semibold", COLOR_SOLAR[t.estado])}>{Object.entries(ESTADOS_TRAMITE).map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select>
            </li>
          );
        })}
      </ul>
      {ventana && <FormularioTramite gestion={gestion} tramite={ventana.tramite} alCerrar={() => setVentana(null)} />}
    </>
  );
}

function FormularioTramite({ gestion, tramite: t, alCerrar }: { gestion: number; tramite?: Tramite; alCerrar: () => void }) {
  const [inicio] = React.useState(() => ({ nombre: t?.nombre ?? "", ante: t?.ante ?? "", estado: (t?.estado ?? "pendiente") as EstadoTramite, radicado: t?.radicado ?? "", radicado_en: t?.radicado_en ?? "", limite: t?.limite ?? "", enlace: t?.enlace ?? "", nota: t?.nota ?? "" }));
  const [f, setF] = React.useState(inicio);
  const { error, guardando, guardar } = useGuardar(alCerrar);
  const pon = (c: keyof typeof f) => (e: Cambio) => setF({ ...f, [c]: e.target.value });
  const borrar = async () => {
    if (await confirmar({ titulo: `¿Quitar «${t!.nombre}»?`, texto: "Si este proyecto no lo necesita, también se puede dejar como «No aplica».", aceptar: "Quitar", peligro: true })) await guardar(borrarTramite(t!.id), "Quitado.");
  };
  return (
    <Ventana titulo={t ? "Editar trámite" : "Agregar trámite"} cambios={JSON.stringify(f) !== JSON.stringify(inicio)} ancho="max-w-xl" alCerrar={alCerrar}>
      <form onSubmit={(e) => { e.preventDefault(); void guardar(guardarTramite(gestion, t?.id ?? null, f)); }}>
        <div className="pnl-hoja-cuerpo grid grid-cols-2 gap-4 p-6">
          <Campo rotulo="Trámite" className="col-span-2"><input value={f.nombre} onChange={pon("nombre")} className={CAMPO} /></Campo>
          <Campo rotulo="Ante quién"><input value={f.ante} onChange={pon("ante")} className={CAMPO} /></Campo>
          <Campo rotulo="Estado"><select value={f.estado} onChange={pon("estado")} className={CAMPO}>{Object.entries(ESTADOS_TRAMITE).map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></Campo>
          <Campo rotulo="Número de radicado"><input value={f.radicado} onChange={pon("radicado")} className={CAMPO} /></Campo>
          <Campo rotulo="Cuándo se radicó"><input type="date" value={f.radicado_en} onChange={pon("radicado_en")} className={CAMPO} /></Campo>
          <Campo rotulo="Para cuándo se espera" className="col-span-2"><input type="date" value={f.limite} onChange={pon("limite")} className={CAMPO} /></Campo>
          <Campo rotulo="Enlace del documento" className="col-span-2"><input type="url" value={f.enlace} onChange={pon("enlace")} placeholder="https://" className={CAMPO} /></Campo>
          <Campo rotulo="Nota" className="col-span-2"><textarea rows={3} value={f.nota} onChange={pon("nota")} className={CAMPO} /></Campo>
        </div>
        <PieFormulario guardando={guardando} texto="Guardar" error={error} extra={t && <button type="button" onClick={() => void borrar()} className="flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-destructive"><Trash2 size={16} /> Quitar</button>} />
      </form>
    </Ventana>
  );
}
