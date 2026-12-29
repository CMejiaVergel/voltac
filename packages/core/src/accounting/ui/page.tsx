"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, FilePlus2, FileSignature, TrendingDown, TrendingUp } from "lucide-react";
import { mensajeDe } from "../../dialogos";
import { verDia } from "../../fechas";
import { cn } from "../../utils";
import { dinero, sumar } from "../comun";
import { MesAMes, type Mes } from "./MesAMes";
import { pedir } from "../../pedir";
import { Cargando, Fallo } from "../../piezas";

interface Pendiente {
  id: number;
  number: string;
  type: "emitted" | "received";
  tercero: string | null;
  due_date: string;
  currency: string;
  saldo: number;
  dias: number;
}
interface Monto {
  currency: string;
  total: number;
}
interface Resumen {
  mensual: Mes[];
  /** El mes pasado, hasta el mismo día que va de este. */
  antes: Mes;
  pendiente: Pendiente[];
  esperando: Monto[];
  por_facturar: (Monto & { invoiced_pct: number })[];
  clientes: { id: number; name: string; currency: string; total: number }[];
  recientes: { id: number; type: string; date: string; description: string; amount: number; currency: string; status: string }[];
  otras_monedas: boolean;
}

const TARJETA = "rounded-xl border border-border bg-background p-5 shadow-sm";

function Titulo({ texto, href, enlace }: { texto: string; href?: string; enlace?: string }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h3 className="font-semibold text-foreground">{texto}</h3>
      {href && (
        <Link href={href} className="flex min-h-9 items-center gap-1 text-sm font-medium text-primary hover:underline">
          {enlace ?? "Ver todo"} <ArrowRight size={14} />
        </Link>
      )}
    </div>
  );
}

const cuando = (dias: number) =>
  dias < -1 ? `Venció hace ${-dias} días` : dias === -1 ? "Venció ayer" : dias === 0 ? "Vence hoy" : dias === 1 ? "Vence mañana" : `Vence en ${dias} días`;

export default function ResumenContable() {
  const [r, setR] = React.useState<Resumen | null>(null);
  const [fallo, setFallo] = React.useState("");
  const cargar = React.useCallback(() => {
    setFallo("");
    pedir<Resumen>("/api/accounting/dashboard").then(setR, (e) => setFallo(mensajeDe(e)));
  }, []);
  React.useEffect(cargar, [cargar]);

  if (!r) return fallo ? <Fallo texto={fallo} reintentar={cargar} /> : <Cargando texto="Sumando…" />;

  const mes = r.mensual[r.mensual.length - 1];
  const contra = (ahora: number, antes: number) => {
    const dif = ahora - antes;
    return dif === 0 ? "Igual que el mes pasado a esta fecha" : `${dinero(Math.abs(dif))} ${dif > 0 ? "más" : "menos"} que el mes pasado a esta fecha`;
  };
  const de = (tipo: string) => r.pendiente.filter((p) => p.type === tipo);
  const deuda = (tipo: string) => {
    const vencidas = de(tipo).filter((p) => p.dias < 0);
    return { valor: sumar(de(tipo), (p) => p.saldo), nota: vencidas.length ? `Vencido: ${sumar(vencidas, (p) => p.saldo)}` : de(tipo).length ? "Nada vencido" : "Al día", alerta: vencidas.length > 0 };
  };
  const mayor = r.clientes[0]?.total || 1;

  return (
    <div className="space-y-6">
      <div className="pnl-encabezado">
        <h2 className="text-2xl font-bold text-secondary">Resumen</h2>
        <p className="mt-1 text-sm text-muted-foreground">Cómo va el mes, qué falta por cobrar y qué hay que pagar.</p>
      </div>

      <div className="pnl-cifras grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { rotulo: "Entró este mes", valor: dinero(mes.ingresos), nota: contra(mes.ingresos, r.antes.ingresos), href: "/admin/accounting/ingresos-egresos" },
          { rotulo: "Salió este mes", valor: dinero(mes.egresos), nota: contra(mes.egresos, r.antes.egresos), href: "/admin/accounting/ingresos-egresos" },
          { rotulo: "Por cobrar", ...deuda("emitted"), href: "/admin/accounting/reportes?ver=cartera" },
          { rotulo: "Por pagar", ...deuda("received"), href: "/admin/accounting/reportes?ver=cartera" },
        ].map((k) => (
          <Link key={k.rotulo} href={k.href} className="block rounded-xl border border-border bg-background p-4 shadow-sm transition-colors hover:border-primary">
            <p className="text-xs font-medium text-muted-foreground">{k.rotulo}</p>
            <p className="mt-1 text-xl font-bold text-foreground">{k.valor}</p>
            <p className={cn("mt-0.5 text-xs", "alerta" in k && k.alerta ? "font-semibold text-orange-700" : "text-muted-foreground")}>{k.nota}</p>
          </Link>
        ))}
      </div>

      <div className="pnl-botonera flex flex-wrap gap-2">
        {[
          { texto: "Nueva cotización", href: "/admin/accounting/cotizaciones?nueva=1", icono: <FileSignature size={16} /> },
          { texto: "Nueva factura", href: "/admin/accounting/facturacion?nueva=1", icono: <FilePlus2 size={16} /> },
          { texto: "Registrar ingreso", href: "/admin/accounting/ingresos-egresos?nuevo=Ingreso", icono: <TrendingUp size={16} /> },
          { texto: "Registrar gasto", href: "/admin/accounting/ingresos-egresos?nuevo=Egreso", icono: <TrendingDown size={16} /> },
        ].map((b) => (
          <Link key={b.texto} href={b.href} className="flex items-center justify-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-secondary/5">
            {b.icono} {b.texto}
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className={cn(TARJETA, "min-w-0 lg:col-span-2")}>
          <Titulo texto="Los últimos doce meses" href="/admin/accounting/reportes" enlace="Ver informes" />
          <MesAMes meses={r.mensual} />
          {r.otras_monedas && <p className="mt-2 text-xs text-muted-foreground">En pesos. Los movimientos en otras monedas están en los informes.</p>}
        </section>

        <section className={TARJETA}>
          <Titulo texto="Cotizaciones" href="/admin/accounting/cotizaciones" enlace="Ver tablero" />
          <dl className="divide-y divide-border">
            {[
              { rotulo: "Esperando respuesta", filas: r.esperando, valor: (q: Monto) => q.total },
              { rotulo: "Aceptadas, por facturar", filas: r.por_facturar, valor: (q: Monto & { invoiced_pct?: number }) => (q.total * (100 - (q.invoiced_pct ?? 0))) / 100 },
            ].map((c) => (
              <div key={c.rotulo} className="py-3">
                <dt className="text-sm text-muted-foreground">{c.rotulo}</dt>
                <dd className="mt-0.5 flex items-baseline justify-between gap-3">
                  <span className="text-lg font-bold text-foreground">{c.filas.length ? sumar(c.filas as Monto[], c.valor) : "Ninguna"}</span>
                  {c.filas.length > 0 && <span className="text-sm text-muted-foreground">{c.filas.length} {c.filas.length === 1 ? "cotización" : "cotizaciones"}</span>}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className={TARJETA}>
          <Titulo texto="Lo que se vence primero" href="/admin/accounting/calendario" enlace="Ver calendario" />
          {r.pendiente.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">No hay facturas pendientes.</p>
          ) : (
            <ul className="divide-y divide-border">
              {r.pendiente.slice(0, 6).map((p) => (
                <li key={p.id}>
                  <Link href={`/admin/accounting/facturacion?factura=${p.id}&tipo=${p.type}`} className="flex items-center gap-3 py-2.5 text-sm transition-colors hover:bg-secondary/5">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-foreground">{p.type === "emitted" ? "Cobrar a" : "Pagar a"} {p.tercero ?? "sin nombre"}</span>
                      <span className={cn("text-xs", p.dias < 0 ? "font-semibold text-orange-700" : "text-muted-foreground")}>{cuando(p.dias)} · {p.number}</span>
                    </span>
                    <span className="font-semibold tabular-nums text-foreground">{dinero(p.saldo, p.currency)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={TARJETA}>
          <Titulo texto="Movimientos recientes" href="/admin/accounting/ingresos-egresos" />
          {r.recientes.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">Todavía no hay movimientos.</p>
          ) : (
            <ul className="divide-y divide-border">
              {r.recientes.map((t) => (
                <li key={t.id} className="flex items-center gap-3 py-2.5 text-sm">
                  <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-full", t.type === "Ingreso" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700")}>
                    {t.type === "Ingreso" ? <TrendingUp size={15} /> : <TrendingDown size={15} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-foreground">{t.description}</span>
                    <span className="text-xs text-muted-foreground">{verDia(t.date)}{t.status === "Pendiente" && " · pendiente"}</span>
                  </span>
                  <span className="font-semibold tabular-nums text-foreground">{t.type === "Egreso" ? "-" : "+"}{dinero(t.amount, t.currency)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {r.clientes.length > 0 && (
        <section className={TARJETA}>
          <Titulo texto="A quién más le has facturado este año" href="/admin/accounting/clientes-proveedores" enlace="Ver clientes" />
          <ul className="space-y-3">
            {r.clientes.map((c) => (
              <li key={c.id} className="text-sm">
                <Link href={`/admin/accounting/clientes-proveedores?cliente=${c.id}`} className="block">
                  <span className="mb-1 flex items-baseline justify-between gap-3">
                    <span className="min-w-0 truncate font-medium text-foreground">{c.name}</span>
                    <span className="font-semibold tabular-nums text-foreground">{dinero(c.total, c.currency)}</span>
                  </span>
                  <span className="block h-2 overflow-hidden rounded-full bg-secondary/10">
                    <span className="block h-full rounded-full bg-primary" style={{ width: `${(c.total / mayor) * 100}%` }} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
