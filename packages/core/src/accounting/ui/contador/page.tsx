"use client";

import * as React from "react";
import Link from "next/link";
import { CircleAlert, CircleCheck, FileSpreadsheet, Lock, LockOpen, Plus, Trash2 } from "lucide-react";
import { avisar, confirmar, mensajeDe } from "../../../dialogos";
import { hoy, verDia } from "../../../fechas";
import { cn } from "../../../utils";
import { pedir } from "../../../pedir";
import { BotonIcono, CAMPO, Campo, Cargando, Fallo, PieFormulario, Ventana } from "../../../piezas";
import { dinero } from "../../comun";
import { Periodo, rangoDe, type IdPeriodo, type Rango } from "../Periodo";

const RUTA = "/api/accounting/contador";
const TARJETA = "rounded-xl border border-border bg-background p-5 shadow-sm";

interface Datos {
  comprobantes: { id: number; numero: string; clase: string; fecha: string; detalle: string; lineas: { cuenta: string; nombre: string; debito: number; credito: number }[] }[];
  cerrado_hasta: string;
  avisos: { texto: string; enlace?: string }[];
  cuentas: { code: string; name: string }[];
}
type Renglon = { cuenta: string; debito: string; credito: string };
const VACIO: Renglon = { cuenta: "", debito: "", credito: "" };

function Comprobante({ clase, cuentas, alCerrar, alGuardar }: { clase: "apertura" | "ajuste"; cuentas: Datos["cuentas"]; alCerrar: () => void; alGuardar: () => void }) {
  const apertura = clase === "apertura";
  const [fecha, setFecha] = React.useState(apertura ? `${Number(hoy().slice(0, 4)) - 1}-12-31` : hoy());
  const [detalle, setDetalle] = React.useState(apertura ? "Saldos iniciales" : "");
  const [lineas, setLineas] = React.useState<Renglon[]>([VACIO, VACIO]);
  const [error, setError] = React.useState("");
  const [guardando, setGuardando] = React.useState(false);
  const poner = (i: number, c: Partial<Renglon>) => setLineas((v) => v.map((l, j) => (j === i ? { ...l, ...c } : l)));
  const suma = (k: "debito" | "credito") => lineas.reduce((s, l) => s + (Number(l[k]) || 0), 0);
  const dif = Math.round((suma("debito") - suma("credito")) * 100) / 100;
  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    setError("");
    try {
      const r = await pedir(RUTA, { metodo: "POST", datos: { clase, fecha, detalle, lineas: lineas.filter((l) => l.cuenta).map((l) => ({ cuenta: l.cuenta, debito: Number(l.debito) || 0, credito: Number(l.credito) || 0 })) } });
      avisar(`${r.numero} guardado.`);
      alGuardar();
      alCerrar();
    } catch (e) {
      setError(mensajeDe(e));
      setGuardando(false);
    }
  };
  return (
    <Ventana titulo={apertura ? "Saldos iniciales" : "Ajuste contable"} detalle={apertura ? "Con cuánto venía la empresa antes de usar el panel. Están en el último balance del contador." : "Depreciación, provisiones o cualquier asiento que pida el contador."} cambios={!!lineas[0].cuenta} ancho="max-w-3xl" alCerrar={alCerrar}>
      <form onSubmit={guardar}>
        <div className="pnl-hoja-cuerpo space-y-4 p-6">
          <div className="grid grid-cols-2 gap-4">
            <Campo rotulo="Fecha"><input type="date" required value={fecha} onChange={(e) => setFecha(e.target.value)} className={CAMPO} /></Campo>
            <Campo rotulo="De qué es"><input required value={detalle} onChange={(e) => setDetalle(e.target.value)} className={CAMPO} /></Campo>
          </div>
          <p className="text-xs text-muted-foreground">Lo que la empresa tiene va en débito; lo que debe y lo que pusieron los socios, en crédito. Las dos columnas tienen que sumar igual.</p>
          <div className="space-y-2">
            {lineas.map((l, i) => (
              <div key={i} className="grid grid-cols-[1fr_1fr_2.5rem] gap-2 rounded-lg border border-border p-2 sm:grid-cols-[1fr_9rem_9rem_2.5rem] sm:border-0 sm:p-0">
                <select aria-label={`Cuenta ${i + 1}`} value={l.cuenta} onChange={(e) => poner(i, { cuenta: e.target.value })} className={cn(CAMPO, "col-span-3 sm:col-span-1")}>
                  <option value="">Elegir cuenta…</option>
                  {cuentas.map((c) => <option key={c.code} value={c.code}>{c.code} · {c.name}</option>)}
                </select>
                <input aria-label={`Débito ${i + 1}`} placeholder="Débito" type="number" min="0" step="any" value={l.debito} onChange={(e) => poner(i, { debito: e.target.value, credito: "" })} onWheel={(e) => e.currentTarget.blur()} className={cn(CAMPO, "text-right")} />
                <input aria-label={`Crédito ${i + 1}`} placeholder="Crédito" type="number" min="0" step="any" value={l.credito} onChange={(e) => poner(i, { credito: e.target.value, debito: "" })} onWheel={(e) => e.currentTarget.blur()} className={cn(CAMPO, "text-right")} />
                {lineas.length > 2 ? <button type="button" aria-label={`Quitar la línea ${i + 1}`} onClick={() => setLineas((v) => v.filter((_, j) => j !== i))} className="grid place-items-center rounded text-destructive hover:bg-destructive/10"><Trash2 size={15} /></button> : <span />}
              </div>
            ))}
          </div>
          <button type="button" onClick={() => setLineas((v) => [...v, VACIO])} className="flex min-h-9 items-center gap-1.5 text-sm font-medium text-primary hover:underline"><Plus size={15} /> Agregar cuenta</button>
          <p className={cn("text-sm font-semibold", dif ? "text-red-700" : "text-green-700")}>{dif ? `Faltan ${dinero(Math.abs(dif))} en ${dif > 0 ? "créditos" : "débitos"}.` : suma("debito") ? `Cuadra: ${dinero(suma("debito"))} en cada lado.` : "Escribe los valores."}</p>
          {apertura && dif > 0 && <button type="button" onClick={() => setLineas((v) => [...v.filter((l) => l.cuenta), { cuenta: "3115", debito: "", credito: String(dif) }])} className="min-h-9 text-sm font-medium text-primary underline underline-offset-4">Poner la diferencia como aportes de los socios</button>}
        </div>
        <PieFormulario guardando={guardando} texto="Guardar" error={error} />
      </form>
    </Ventana>
  );
}

export default function ContadorPage() {
  const [d, setD] = React.useState<Datos | null>(null);
  const [fallo, setFallo] = React.useState("");
  const [periodo, setPeriodo] = React.useState<IdPeriodo>("ano");
  const [rango, setRango] = React.useState<Rango>(() => rangoDe("ano"));
  const [nuevo, setNuevo] = React.useState<"apertura" | "ajuste" | null>(null);
  const [cierre, setCierre] = React.useState("");
  const cargar = React.useCallback(() => {
    setFallo("");
    pedir<Datos>(RUTA).then((x) => { setD(x); setCierre(x.cerrado_hasta); }, (e) => setFallo(mensajeDe(e)));
  }, []);
  React.useEffect(cargar, [cargar]);
  if (!d) return fallo ? <Fallo texto={fallo} reintentar={cargar} /> : <Cargando />;
  const apertura = d.comprobantes.some((c) => c.clase === "apertura");

  const cerrar = (hasta: string) =>
    confirmar({
      titulo: hasta ? `¿Cerrar hasta el ${verDia(hasta)}?` : "¿Abrir la contabilidad?",
      texto: hasta ? "Nada con fecha de ese día o antes se podrá crear ni cambiar. Hazlo cuando ya se haya declarado ese periodo; se puede volver a abrir." : "Se podrá cambiar lo de los meses ya entregados. Avísale al contador si corriges algo.",
      aceptar: hasta ? "Cerrar" : "Abrir",
      peligro: !hasta,
      hacer: async () => { await pedir(RUTA, { metodo: "PUT", datos: { cerrado_hasta: hasta } }); avisar(hasta ? "Contabilidad cerrada." : "Contabilidad abierta."); cargar(); },
    });
  const quitar = (c: Datos["comprobantes"][0]) =>
    confirmar({ titulo: `¿Quitar ${c.numero}?`, texto: "Deja de contar en los estados financieros.", aceptar: "Quitar", peligro: true, hacer: async () => { await pedir(`${RUTA}?id=${c.id}`, { metodo: "DELETE" }); avisar("Quitado."); cargar(); } });

  return (
    <div className="space-y-6">
      <div className="pnl-encabezado">
        <h2 className="text-2xl font-bold text-secondary">Contador</h2>
        <p className="mt-1 text-sm text-muted-foreground">Todo lo que te pide para declarar, en un solo archivo. Las declaraciones las presenta tu contador.</p>
      </div>
      <section className={cn(TARJETA, "space-y-4")}>
        <div>
          <h3 className="font-semibold text-foreground">Paquete para el contador</h3>
          <p className="mt-1 text-sm text-muted-foreground">Un Excel con estado de resultados, balance general, flujo de efectivo, balance de prueba, libro diario, auxiliares, ventas, compras, IVA, retenciones, terceros, cartera y bancos.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Periodo id={periodo} rango={rango} alCambiar={(id, r) => { setPeriodo(id); setRango(r); }} />
          <a href={`/api/accounting/informes/archivo?${new URLSearchParams({ desde: rango.desde || "2000-01-01", hasta: rango.hasta || hoy() })}`} download className="flex min-h-11 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-white transition-colors hover:bg-primary/90"><FileSpreadsheet size={16} /> Descargar</a>
        </div>
        <p className="text-sm text-muted-foreground">Cada uno por separado, y en PDF, está en <Link href="/admin/accounting/reportes" className="font-medium text-primary underline underline-offset-4">Informes</Link>.</p>
      </section>

      <section className={TARJETA}>
        <h3 className="mb-3 font-semibold text-foreground">Antes de entregarlo</h3>
        <ul className="space-y-2 text-sm">
          {!apertura && <li className="flex gap-2"><CircleAlert size={17} className="mt-0.5 shrink-0 text-amber-600" /> <span>Faltan los saldos iniciales. Si la empresa ya tenía plata, deudas o equipos, el balance no los muestra.</span></li>}
          {d.avisos.map((a) => <li key={a.texto} className="flex gap-2"><CircleAlert size={17} className="mt-0.5 shrink-0 text-amber-600" /> <span>{a.texto} {a.enlace && <Link href={a.enlace} className="font-semibold text-primary underline underline-offset-4">Corregir</Link>}</span></li>)}
          {apertura && !d.avisos.length && <li className="flex gap-2"><CircleCheck size={17} className="mt-0.5 shrink-0 text-green-600" /> No hay nada pendiente.</li>}
        </ul>
      </section>

      <section className={cn(TARJETA, "space-y-4")}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-semibold text-foreground">Saldos iniciales y ajustes</h3>
          <div className="flex gap-2">
            {!apertura && <button type="button" onClick={() => setNuevo("apertura")} className="flex min-h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium hover:bg-secondary/5"><Plus size={15} /> Saldos iniciales</button>}
            <button type="button" onClick={() => setNuevo("ajuste")} className="flex min-h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium hover:bg-secondary/5"><Plus size={15} /> Ajuste</button>
          </div>
        </div>
        {d.comprobantes.length === 0 ? <p className="text-sm text-muted-foreground">Todavía no hay.</p> : (
          <ul className="divide-y divide-border border-y border-border">
            {d.comprobantes.map((c) => (
              <li key={c.id} className="py-3 text-sm">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1"><p className="font-semibold text-foreground">{c.numero} · {c.detalle}</p><p className="text-xs text-muted-foreground">{verDia(c.fecha)}</p></div>
                  <BotonIcono titulo={`Quitar ${c.numero}`} color="text-destructive hover:bg-destructive/10" onClick={() => void quitar(c)}><Trash2 size={15} /></BotonIcono>
                </div>
                <details className="mt-1">
                  <summary className="cursor-pointer text-xs font-medium text-primary">Ver las cuentas</summary>
                  <ul className="mt-2 space-y-1">{c.lineas.map((l, i) => <li key={i} className="flex justify-between gap-3 text-xs"><span>{l.cuenta} {l.nombre}</span><span className="shrink-0 tabular-nums">{l.debito ? `Débito ${dinero(l.debito)}` : `Crédito ${dinero(l.credito)}`}</span></li>)}</ul>
                </details>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={cn(TARJETA, "space-y-3")}>
        <h3 className="flex items-center gap-2 font-semibold text-foreground">{d.cerrado_hasta ? <Lock size={17} /> : <LockOpen size={17} />} Cierre</h3>
        <p className="text-sm text-muted-foreground">{d.cerrado_hasta ? `Cerrada hasta el ${verDia(d.cerrado_hasta)}: nada de antes se puede cambiar.` : "Cuando el contador ya declaró un periodo, ciérralo para que nadie cambie esos números por error."}</p>
        <div className="flex flex-wrap items-end gap-3">
          <Campo rotulo="Cerrar hasta"><input type="date" max={hoy()} value={cierre} onChange={(e) => setCierre(e.target.value)} className={CAMPO} /></Campo>
          <button type="button" disabled={!cierre || cierre === d.cerrado_hasta} onClick={() => void cerrar(cierre)} className="min-h-10 rounded-lg border border-border px-4 text-sm font-semibold hover:bg-secondary/5 disabled:opacity-50">Cerrar</button>
          {d.cerrado_hasta && <button type="button" onClick={() => void cerrar("")} className="min-h-10 rounded-lg px-4 text-sm font-semibold text-destructive hover:bg-destructive/10">Abrir todo</button>}
        </div>
      </section>
      {nuevo && <Comprobante clase={nuevo} cuentas={d.cuentas} alCerrar={() => setNuevo(null)} alGuardar={cargar} />}
    </div>
  );
}
