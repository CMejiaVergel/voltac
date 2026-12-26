"use client";

import * as React from "react";
import Link from "next/link";
import { Download } from "lucide-react";
import { mensajeDe } from "../../../dialogos";
import { hoy, verDia, verMes } from "../../../fechas";
import { cn } from "../../../utils";
import { EDADES, dinero } from "../../comun";
import { COLOR_EGRESO, COLOR_INGRESO, MesAMes, type Mes } from "../MesAMes";
import { Periodo, rangoDe, type IdPeriodo, type Rango } from "../Periodo";
import { pedir } from "../../../pedir";
import { Barras, Cargando, Cifras, Fallo, Nota } from "../../../piezas";

interface Cartera {
  total: number;
  tramos: number[];
  filas: { id: number; number: string; type: string; tercero: string | null; due_date: string; saldo: number; dias: number }[];
}
interface Informes extends Rango {
  moneda: string;
  monedas: string[];
  resultado: {
    ingresos: number;
    egresos: number;
    mensual: Mes[];
    categorias: { type: string; code: string | null; name: string; total: number; cuantos: number }[];
  };
  cobrar: Cartera;
  pagar: Cartera;
  impuestos: { ventas: number; generado: number; compras: number; descontable: number; retenidas: number; practicadas: number };
  ventas: {
    total: number;
    clientes: { id: number | null; name: string; total: number; cuantas: number; cobrado: number }[];
    cotizado: number;
    cotizaciones: number;
    ganadas: number;
    valorGanado: number;
    perdidas: number;
    esperando: number;
  };
}

const VISTAS = { resultado: "Caja", cartera: "Cartera", impuestos: "Impuestos", ventas: "Ventas" };
type Vista = keyof typeof VISTAS;

const TARJETA = "rounded-xl border border-border bg-background p-5 shadow-sm";
const CELDA = "px-4 py-3";

function Categorias({ titulo, filas, total, color, plata }: { titulo: string; filas: Informes["resultado"]["categorias"]; total: number; color: string; plata: (n: number) => string }) {
  return (
    <section className={TARJETA}>
      <h3 className="mb-3 font-semibold text-foreground">{titulo}</h3>
      <Barras filas={filas.map((c) => ({ nombre: c.name, valor: c.total, texto: plata(c.total) }))} total={total} color={color} vacio="Nada en este periodo." />
    </section>
  );
}

function Deudas({ titulo, de, vacio, plata }: { titulo: string; de: Cartera; vacio: string; plata: (n: number) => string }) {
  return (
    <section className="overflow-hidden rounded-xl border border-border bg-background shadow-sm">
      <div className="flex items-baseline justify-between gap-3 border-b border-border px-5 py-4">
        <h3 className="font-semibold text-foreground">{titulo}</h3>
        <strong className="text-lg tabular-nums text-foreground">{plata(de.total)}</strong>
      </div>
      {de.filas.length === 0 ? (
        <p className="px-5 py-6 text-sm text-muted-foreground">{vacio}</p>
      ) : (
        <>
          <dl className="border-b border-border px-5 py-2 text-sm">
            {EDADES.map((e, i) => (
              <div key={e} className={cn("flex justify-between gap-3 py-1.5", !de.tramos[i] && "text-muted-foreground", i > 0 && de.tramos[i] > 0 && "font-semibold")}>
                <dt>{i === 0 ? e : `Vencido ${e.toLowerCase()}`}</dt>
                <dd className="tabular-nums">{plata(de.tramos[i])}</dd>
              </div>
            ))}
          </dl>
          <ul className="divide-y divide-border">
            {de.filas.map((f) => (
              <li key={f.id}>
                <Link href={`/admin/accounting/facturacion?factura=${f.id}&tipo=${f.type}`} className="flex items-center gap-3 px-5 py-3 text-sm transition-colors hover:bg-secondary/5">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-foreground">{f.tercero ?? "Sin nombre"}</span>
                    <span className={cn("text-xs", f.dias < 0 ? "font-semibold text-orange-700" : "text-muted-foreground")}>
                      {f.number} · {f.dias < 0 ? `venció el ${verDia(f.due_date)}` : `vence el ${verDia(f.due_date)}`}
                    </span>
                  </span>
                  <span className="font-semibold tabular-nums text-foreground">{plata(f.saldo)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

export default function ReportesPage() {
  const [vista, setVista] = React.useState<Vista>("resultado");
  const [periodo, setPeriodo] = React.useState<IdPeriodo>("ano");
  const [rango, setRango] = React.useState<Rango>(() => rangoDe("ano"));
  const [moneda, setMoneda] = React.useState("COP");
  const [i, setI] = React.useState<Informes | null>(null);
  const [fallo, setFallo] = React.useState("");

  // Hasta hoy: los meses que faltan saldrían en cero, como si se hubiera dejado de vender.
  const consulta = new URLSearchParams({ desde: rango.desde, hasta: rango.hasta > hoy() ? hoy() : rango.hasta, moneda }).toString();
  const cargar = React.useCallback(async () => {
    setFallo("");
    try {
      setI(await pedir<Informes>(`/api/accounting/reports?${consulta}`));
    } catch (e) {
      setFallo(mensajeDe(e));
    }
  }, [consulta]);
  React.useEffect(() => void cargar(), [cargar]);

  React.useEffect(() => {
    const ver = new URLSearchParams(window.location.search).get("ver");
    if (ver && ver in VISTAS) setVista(ver as Vista);
  }, []);

  const plata = (n: number) => dinero(n, moneda);

  return (
    <div className="space-y-6">
      <div className="pnl-encabezado flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold text-secondary">Informes</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {i && vista !== "cartera" ? `Del ${verDia(i.desde)} al ${verDia(i.hasta)}.` : "Lo que está pendiente hoy."}
          </p>
        </div>
        <div className="flex gap-2">
          <a href={`/api/accounting/export?entity=reports&${consulta}`} download className="flex items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-secondary/5">
            <Download size={16} /> Descargar en Excel
          </a>
        </div>
      </div>

      <div className="space-y-3">
        <div className="pnl-segmentos flex gap-2 overflow-x-auto">
          {(Object.keys(VISTAS) as Vista[]).map((v) => (
            <button key={v} type="button" aria-pressed={vista === v} onClick={() => setVista(v)} className={cn("whitespace-nowrap rounded-lg border px-3 py-2 text-sm font-medium transition-colors", vista === v ? "border-secondary bg-secondary text-white" : "border-border text-muted-foreground hover:bg-secondary/5")}>
              {VISTAS[v]}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          {vista !== "cartera" && <Periodo id={periodo} rango={rango} sin={["todo"]} alCambiar={(id, r) => { setPeriodo(id); setRango(r); }} />}
          {i && i.monedas.length > 1 && (
            <select aria-label="Moneda" value={moneda} onChange={(e) => setMoneda(e.target.value)} className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground">
              {i.monedas.map((m) => <option key={m}>{m}</option>)}
            </select>
          )}
        </div>
      </div>

      {fallo && <Fallo texto={fallo} reintentar={() => void cargar()} />}
      {!i ? (
        !fallo && <Cargando texto="Calculando…" />
      ) : vista === "resultado" ? (
        <>
          <Cifras
            datos={[
              { rotulo: "Entró", valor: plata(i.resultado.ingresos) },
              { rotulo: "Salió", valor: plata(i.resultado.egresos) },
              { rotulo: "Quedó", valor: plata(i.resultado.ingresos - i.resultado.egresos), nota: "Cuenta la plata cuando se mueve, no cuando se factura." },
            ]}
          />
          <section className={cn(TARJETA, "min-w-0")}>
            <h3 className="mb-3 font-semibold text-foreground">Mes a mes</h3>
            <MesAMes meses={i.resultado.mensual} moneda={moneda} />
          </section>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Categorias titulo="De dónde entró" filas={i.resultado.categorias.filter((c) => c.type === "Ingreso")} total={i.resultado.ingresos} color={COLOR_INGRESO} plata={plata} />
            <Categorias titulo="En qué se fue" filas={i.resultado.categorias.filter((c) => c.type === "Egreso")} total={i.resultado.egresos} color={COLOR_EGRESO} plata={plata} />
          </div>
          <div className="pnl-marco overflow-hidden rounded-xl border border-border bg-background shadow-sm">
            <table className="pnl-cuadro w-full text-sm">
              <thead className="border-b border-border bg-secondary/5 text-xs font-medium text-muted-foreground">
                <tr><th className={`${CELDA} text-left`}>Mes</th><th className={`${CELDA} text-right`}>Entró</th><th className={`${CELDA} text-right`}>Salió</th><th className={`${CELDA} text-right`}>Quedó</th></tr>
              </thead>
              <tbody>
                {i.resultado.mensual.map((m) => (
                  <tr key={m.mes} className="border-b border-border last:border-0">
                    <td className={`${CELDA} font-medium text-foreground first-letter:uppercase`}>{verMes(m.mes)}</td>
                    <td className={`${CELDA} text-right tabular-nums`}>{plata(m.ingresos)}</td>
                    <td className={`${CELDA} text-right tabular-nums`}>{plata(m.egresos)}</td>
                    <td className={cn(CELDA, "text-right font-semibold tabular-nums", m.ingresos < m.egresos && "text-red-700")}>{plata(m.ingresos - m.egresos)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : vista === "cartera" ? (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
          <Deudas titulo="Por cobrar" de={i.cobrar} vacio="Nadie te debe nada." plata={plata} />
          <Deudas titulo="Por pagar" de={i.pagar} vacio="No le debes a nadie." plata={plata} />
        </div>
      ) : vista === "impuestos" ? (
        <>
          <Cifras
            datos={[
              { rotulo: "IVA generado", valor: plata(i.impuestos.generado), nota: `De ${plata(i.impuestos.ventas)} en ventas` },
              { rotulo: "IVA descontable", valor: plata(i.impuestos.descontable), nota: `De ${plata(i.impuestos.compras)} en compras` },
              {
                rotulo: i.impuestos.generado >= i.impuestos.descontable ? "Diferencia por pagar" : "Diferencia a favor",
                valor: plata(Math.abs(i.impuestos.generado - i.impuestos.descontable)),
              },
            ]}
          />
          <section className={TARJETA}>
            <h3 className="mb-1 font-semibold text-foreground">Retenciones</h3>
            <dl className="divide-y divide-border text-sm">
              {[
                ["Las que te hicieron tus clientes", i.impuestos.retenidas],
                ["Las que les hiciste a tus proveedores", i.impuestos.practicadas],
              ].map(([rotulo, valor]) => (
                <div key={rotulo} className="flex justify-between gap-3 py-2.5">
                  <dt className="text-foreground">{rotulo}</dt>
                  <dd className="font-semibold tabular-nums text-foreground">{plata(Number(valor))}</dd>
                </div>
              ))}
            </dl>
          </section>
          <Nota>
            Es un estimado con las facturas y los pagos registrados aquí, sin contar borradores ni anuladas. Confírmalo con tu contador antes de declarar.
            Si declaras IVA cada dos o cada cuatro meses, elige «Este bimestre» o «Este cuatrimestre».
          </Nota>
        </>
      ) : (
        <>
          <Cifras
            datos={[
              { rotulo: "Facturado", valor: plata(i.ventas.total), nota: `${i.ventas.clientes.reduce((a, c) => a + c.cuantas, 0)} facturas` },
              { rotulo: "Cotizado", valor: plata(i.ventas.cotizado), nota: `${i.ventas.cotizaciones} cotizaciones enviadas` },
              {
                rotulo: "Cotizaciones aceptadas",
                valor: i.ventas.ganadas + i.ventas.perdidas ? `${Math.round((i.ventas.ganadas / (i.ventas.ganadas + i.ventas.perdidas)) * 100)}%` : "—",
                nota: `${i.ventas.ganadas} aceptadas, ${i.ventas.perdidas} rechazadas o vencidas, ${i.ventas.esperando} esperando`,
              },
            ]}
          />
          <div className="pnl-marco overflow-hidden rounded-xl border border-border bg-background shadow-sm">
            <table className="pnl-cuadro w-full text-sm">
              <thead className="border-b border-border bg-secondary/5 text-xs font-medium text-muted-foreground">
                <tr><th className={`${CELDA} text-left`}>Cliente</th><th className={`${CELDA} text-right`}>Facturado</th><th className={`${CELDA} text-right`}>Cobrado</th></tr>
              </thead>
              <tbody>
                {i.ventas.clientes.length === 0 && <tr><td colSpan={3} className={`${CELDA} text-center text-muted-foreground`}>No hay facturas en este periodo.</td></tr>}
                {i.ventas.clientes.map((c) => (
                  <tr key={c.id ?? c.name} className="border-b border-border last:border-0">
                    <td className={`${CELDA} font-medium text-foreground`}>
                      {c.id ? <Link href={`/admin/accounting/clientes-proveedores?cliente=${c.id}`} className="underline decoration-border underline-offset-4">{c.name}</Link> : c.name}
                      <span className="block text-xs font-normal text-muted-foreground">{c.cuantas} {c.cuantas === 1 ? "factura" : "facturas"}</span>
                    </td>
                    <td className={`${CELDA} text-right font-semibold tabular-nums`}>{plata(c.total)}</td>
                    <td className={`${CELDA} text-right tabular-nums`}>{plata(c.cobrado)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
