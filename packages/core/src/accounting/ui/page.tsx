"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeftRight, ArrowRight, CircleAlert, SlidersHorizontal, Star, FilePlus2, FileSignature, TrendingDown, TrendingUp } from "lucide-react";
import { avisar, mensajeDe } from "../../dialogos";
import { verDia } from "../../fechas";
import { cn } from "../../utils";
import { useSesion } from "../../sesion-cliente";
import type { Vista } from "../catalogo";
import { dinero, sumar } from "../comun";
import { MesAMes, type Mes } from "./MesAMes";
import { pedir } from "../../pedir";
import { Cargando, Fallo, PieFormulario, Ventana } from "../../piezas";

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
interface Tablero {
  cifras?: string[];
  bloques?: string[];
}
interface Resumen {
  libro: Record<"disponible" | "ventas_mes" | "ventas_ano" | "gano_mes" | "gano_ano" | "iva" | "retenciones" | "a_favor" | "avisos", number>;
  tablero: Tablero;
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

const CIFRAS = {
  disponible: "Plata disponible",
  entro: "Entró este mes",
  salio: "Salió este mes",
  cobrar: "Por cobrar",
  pagar: "Por pagar",
  ventas_mes: "Facturado este mes",
  ventas_ano: "Facturado este año",
  gano_mes: "Utilidad del mes",
  gano_ano: "Utilidad del año",
  iva: "IVA por pagar",
  retenciones: "Retenciones por pagar",
  a_favor: "Impuestos a favor",
};
type IdCifra = keyof typeof CIFRAS;
const BLOQUES = { meses: "Los últimos doce meses", cotizaciones: "Cotizaciones", vence: "Lo que se vence primero", recientes: "Movimientos recientes", clientes: "Mejores clientes del año", informes: "Informes que armaste" };
type IdBloque = keyof typeof BLOQUES;
const DE_SIEMPRE: Required<Tablero> = { cifras: ["disponible", "entro", "salio", "cobrar", "pagar", "gano_ano"], bloques: Object.keys(BLOQUES) };

function Personalizar({ tablero, alCerrar, alGuardar }: { tablero: Required<Tablero>; alCerrar: () => void; alGuardar: () => void }) {
  const [t, setT] = React.useState(tablero);
  const [guardando, setGuardando] = React.useState(false);
  const [error, setError] = React.useState("");
  const alternar = (k: "cifras" | "bloques", id: string) => setT((x) => ({ ...x, [k]: x[k].includes(id) ? x[k].filter((y) => y !== id) : [...x[k], id] }));
  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!t.cifras.length) return setError("Deja al menos una cifra.");
    setGuardando(true);
    try {
      await pedir("/api/accounting/settings", { metodo: "PUT", datos: { tablero: JSON.stringify(t) } });
      avisar("Resumen guardado.");
      alGuardar();
      alCerrar();
    } catch (e) {
      setError(mensajeDe(e));
      setGuardando(false);
    }
  };
  const lista = (k: "cifras" | "bloques", opciones: Record<string, string>) => (
    <ul className="grid gap-x-6 sm:grid-cols-2">
      {Object.entries(opciones).map(([id, n]) => (
        <li key={id}><label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" checked={t[k].includes(id)} onChange={() => alternar(k, id)} className="h-4 w-4" /> {n}</label></li>
      ))}
    </ul>
  );
  return (
    <Ventana titulo="Personalizar el resumen" detalle="Las cifras salen en el orden en que las marcas." ancho="max-w-xl" alCerrar={alCerrar}>
      <form onSubmit={guardar}>
        <div className="pnl-hoja-cuerpo space-y-5 p-6">
          <section><h4 className="font-semibold">Cifras</h4>{lista("cifras", CIFRAS)}</section>
          <section><h4 className="font-semibold">Secciones</h4>{lista("bloques", BLOQUES)}</section>
        </div>
        <PieFormulario guardando={guardando} texto="Guardar" error={error} />
      </form>
    </Ventana>
  );
}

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
  const [vistas, setVistas] = React.useState<Vista[]>([]);
  const [eligiendo, setEligiendo] = React.useState(false);
  const sesion = useSesion();
  const cargar = React.useCallback(() => {
    setFallo("");
    void pedir<Vista[]>("/api/accounting/vistas").then(setVistas, () => {});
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
  const tablero = { ...DE_SIEMPRE, ...r.tablero };
  const con = (b: IdBloque) => tablero.bloques.includes(b);
  const INFORMES = "/admin/accounting/reportes?ver=";
  const L = r.libro;
  const dian = "Aproximado: lo confirma el contador";
  const cifras: Record<IdCifra, { valor: string; nota: string; href: string; alerta?: boolean }> = {
    disponible: { valor: dinero(L.disponible), nota: "En bancos y efectivo", href: "/admin/accounting/ingresos-egresos" },
    entro: { valor: dinero(mes.ingresos), nota: contra(mes.ingresos, r.antes.ingresos), href: "/admin/accounting/ingresos-egresos" },
    salio: { valor: dinero(mes.egresos), nota: contra(mes.egresos, r.antes.egresos), href: "/admin/accounting/ingresos-egresos" },
    cobrar: { ...deuda("emitted"), href: `${INFORMES}cobrar` },
    pagar: { ...deuda("received"), href: `${INFORMES}pagar` },
    ventas_mes: { valor: dinero(L.ventas_mes), nota: "Sin IVA", href: `${INFORMES}ventas` },
    ventas_ano: { valor: dinero(L.ventas_ano), nota: "Sin IVA", href: `${INFORMES}ventas` },
    gano_mes: { valor: dinero(L.gano_mes), nota: "Ventas menos costos y gastos", href: `${INFORMES}resultados` },
    gano_ano: { valor: dinero(L.gano_ano), nota: "Ventas menos costos y gastos", href: `${INFORMES}resultados` },
    iva: { valor: dinero(Math.abs(L.iva)), nota: L.iva < 0 ? "A favor de la empresa" : dian, href: `${INFORMES}iva` },
    retenciones: { valor: dinero(L.retenciones), nota: dian, href: `${INFORMES}retenciones` },
    a_favor: { valor: dinero(L.a_favor), nota: "Lo que te han retenido", href: `${INFORMES}retenciones` },
  };

  return (
    <div className="space-y-6">
      <div className="pnl-encabezado flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold text-secondary">Resumen</h2>
          <p className="mt-1 text-sm text-muted-foreground">Cómo va la empresa. Toca una cifra para ver de dónde sale.</p>
        </div>
        {sesion?.rol === "propietario" && (
          <button type="button" onClick={() => setEligiendo(true)} className="flex items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-secondary/5"><SlidersHorizontal size={16} /> Personalizar</button>
        )}
      </div>
      {eligiendo && <Personalizar tablero={tablero} alCerrar={() => setEligiendo(false)} alGuardar={cargar} />}

      <div className={cn("pnl-cifras grid grid-cols-2 gap-4", tablero.cifras.length % 4 === 0 ? "lg:grid-cols-4" : "lg:grid-cols-3")}>
        {(tablero.cifras as IdCifra[]).filter((id) => cifras[id]).map((id) => ({ rotulo: CIFRAS[id], ...cifras[id] })).map((k) => (
          <Link key={k.rotulo} href={k.href} className="block rounded-xl border border-border bg-background p-4 shadow-sm transition-colors hover:border-primary">
            <p className="text-xs font-medium text-muted-foreground">{k.rotulo}</p>
            <p className="mt-1 text-xl font-bold text-foreground">{k.valor}</p>
            <p className={cn("mt-0.5 text-xs", k.alerta ? "font-semibold text-orange-700" : "text-muted-foreground")}>{k.nota}</p>
          </Link>
        ))}
      </div>

      {L.avisos > 0 && (
        <Link href="/admin/accounting/contador" className="flex items-center gap-2 text-sm text-amber-800 hover:underline"><CircleAlert size={16} className="shrink-0" /> Hay {L.avisos} {L.avisos === 1 ? "cosa" : "cosas"} por corregir para que las cuentas queden completas.</Link>
      )}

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

      {con("informes") && vistas.length > 0 && (
        <section className={TARJETA}>
          <Titulo texto="Informes que armaste" href="/admin/accounting/reportes" enlace="Ver todos" />
          <div className="flex flex-wrap gap-2">
            {vistas.map((v) => <Link key={v.id} href={`/admin/accounting/reportes?vista=${v.id}`} className="flex min-h-9 items-center gap-2 rounded-lg border border-border px-3 text-sm font-medium hover:bg-secondary/5"><Star size={15} className="text-amber-500" /> {v.nombre}</Link>)}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 gap-6 empty:hidden lg:grid-cols-3">
        {con("meses") && <section className={cn(TARJETA, "min-w-0", con("cotizaciones") ? "lg:col-span-2" : "lg:col-span-3")}>
          <Titulo texto="Los últimos doce meses" href="/admin/accounting/reportes" enlace="Ver informes" />
          <MesAMes meses={r.mensual} />
          {r.otras_monedas && <p className="mt-2 text-xs text-muted-foreground">En pesos. Los movimientos en otras monedas están en los informes.</p>}
        </section>}

        {con("cotizaciones") && <section className={cn(TARJETA, !con("meses") && "lg:col-span-3")}>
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
        </section>}
      </div>

      <div className="grid grid-cols-1 gap-6 empty:hidden lg:grid-cols-2">
        {con("vence") && <section className={TARJETA}>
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
        </section>}

        {con("recientes") && <section className={TARJETA}>
          <Titulo texto="Movimientos recientes" href="/admin/accounting/ingresos-egresos" />
          {r.recientes.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">Todavía no hay movimientos.</p>
          ) : (
            <ul className="divide-y divide-border">
              {r.recientes.map((t) => (
                <li key={t.id} className="flex items-center gap-3 py-2.5 text-sm">
                  <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-full", t.type === "Ingreso" ? "bg-green-100 text-green-700" : t.type === "Egreso" ? "bg-red-100 text-red-700" : "bg-gray-100 text-gray-700")}>
                    {t.type === "Ingreso" ? <TrendingUp size={15} /> : t.type === "Egreso" ? <TrendingDown size={15} /> : <ArrowLeftRight size={15} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-foreground">{t.description}</span>
                    <span className="text-xs text-muted-foreground">{verDia(t.date)}{t.status === "Pendiente" && " · pendiente"}</span>
                  </span>
                  <span className="font-semibold tabular-nums text-foreground">{t.type === "Egreso" ? "-" : t.type === "Ingreso" ? "+" : ""}{dinero(t.amount, t.currency)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>}
      </div>

      {con("clientes") && r.clientes.length > 0 && (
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
