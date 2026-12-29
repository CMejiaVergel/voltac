"use client";

import * as React from "react";
import { AlertCircle, Info, Loader2, Search, X } from "lucide-react";
import { confirmar } from "./dialogos";
import { cn } from "./utils";

/** Lo que se repite en las pantallas del panel: campos, ventanas, buscadores y avisos de fallo. */

export const CAMPO =
  "w-full bg-background border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 aria-invalid:border-red-500 disabled:cursor-not-allowed disabled:border-transparent disabled:bg-secondary/10 disabled:text-muted-foreground disabled:opacity-100";

export function Campo({ rotulo, error, className, children }: { rotulo: string; error?: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1 block text-sm font-medium">{rotulo}</span>
      {children}
      {error && <span className="mt-1 block text-xs font-medium text-red-700">{error}</span>}
    </label>
  );
}

export function Buscador({ valor, alCambiar, pista }: { valor: string; alCambiar: (v: string) => void; pista: string }) {
  return (
    <div className="relative flex-1">
      <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
      <input
        type="search"
        aria-label={pista}
        placeholder={pista}
        value={valor}
        onChange={(e) => alCambiar(e.target.value)}
        className="w-full rounded-lg border border-border bg-background py-2 pl-9 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
      />
    </div>
  );
}

export { contiene, llano } from "./texto";

export function Fallo({ texto, reintentar }: { texto: string; reintentar?: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
      <AlertCircle size={18} className="shrink-0" />
      <span className="min-w-0 flex-1">{texto}</span>
      {reintentar && (
        <button type="button" onClick={reintentar} className="font-semibold underline underline-offset-4">
          Intentar de nuevo
        </button>
      )}
    </div>
  );
}

/** Algo que conviene saber antes de tocar, sin ser un error. */
export function Nota({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-border bg-secondary/5 px-4 py-3 text-sm text-foreground">
      <Info size={18} className="mt-0.5 shrink-0 text-muted-foreground" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/**
 * La ventana de los formularios. En celular sube desde abajo y se cierra arrastrándola; con
 * teclado, con Escape. Si hay algo escrito pregunta antes: un dedo mal puesto borraba una
 * cotización entera.
 */
export function Ventana({
  titulo,
  detalle,
  cambios = false,
  ancho = "max-w-4xl",
  alCerrar,
  children,
}: {
  titulo: string;
  detalle?: React.ReactNode;
  cambios?: boolean;
  ancho?: string;
  alCerrar: () => void;
  children: React.ReactNode;
}) {
  const id = React.useId();
  const hoja = React.useRef<HTMLDivElement>(null);
  const cerrar = async () => {
    if (
      cambios &&
      !(await confirmar({ titulo: "¿Cerrar sin guardar?", texto: "Se pierde lo que escribiste.", aceptar: "Cerrar sin guardar", peligro: true }))
    ) {
      return;
    }
    alCerrar();
  };
  const alPulsar = React.useRef(cerrar);
  React.useEffect(() => {
    alPulsar.current = cerrar;
  });
  React.useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || document.querySelector("dialog[open]")) return;
      // Con una ventana encima de otra se cierra solo la de arriba.
      if ([...document.querySelectorAll('.pnl-hoja[role="dialog"]')].pop() === hoja.current) void alPulsar.current();
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, []);

  return (
    <div className="pnl-fondo fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm">
      <div ref={hoja} role="dialog" aria-modal="true" aria-labelledby={id} className={cn("pnl-hoja my-4 w-full rounded-2xl border border-border bg-card shadow-2xl", ancho)}>
        <div className="pnl-hoja-cab flex items-center justify-between gap-4 border-b border-border p-6">
          <div className="min-w-0">
            <h3 id={id} className="text-xl font-bold text-foreground">{titulo}</h3>
            {detalle && <p className="mt-0.5 text-sm text-muted-foreground">{detalle}</p>}
          </div>
          <button type="button" data-cerrar aria-label="Cerrar" onClick={() => void cerrar()} className="rounded-full p-2 hover:bg-secondary/10">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Las cifras que encabezan una pantalla. */
export function Cifras({ datos }: { datos: { rotulo: string; valor: React.ReactNode; nota?: React.ReactNode }[] }) {
  return (
    <div className={cn("pnl-cifras grid grid-cols-2 gap-4", datos.length === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3")}>
      {datos.map((k) => (
        <div key={k.rotulo} className="rounded-xl border border-border bg-background p-4 shadow-sm">
          <p className="text-xs font-medium text-muted-foreground">{k.rotulo}</p>
          <p className="mt-1 text-xl font-bold text-foreground">{k.valor}</p>
          {k.nota && <p className="mt-0.5 text-xs [overflow-wrap:anywhere] text-muted-foreground">{k.nota}</p>}
        </div>
      ))}
    </div>
  );
}

/** De más a menos, cada uno con su barra y su porcentaje del total. */
export function Barras({ filas, total, color, vacio }: { filas: { nombre: string; valor: number; texto: string }[]; total: number; color: string; vacio: string }) {
  if (!filas.length) return <p className="py-4 text-sm text-muted-foreground">{vacio}</p>;
  return (
    <ul className="space-y-3">
      {filas.map((f) => (
        <li key={f.nombre} className="text-sm">
          <span className="mb-1 flex items-baseline justify-between gap-3">
            <span className="min-w-0 break-words text-foreground">{f.nombre}</span>
            <span className="shrink-0 font-semibold tabular-nums text-foreground">{f.texto} <span className="font-normal text-muted-foreground">{Math.round((f.valor / (total || 1)) * 100)}%</span></span>
          </span>
          <span className="block h-2 overflow-hidden rounded-full bg-secondary/10">
            <span className="block h-full rounded-full" style={{ width: `${(f.valor / filas[0].valor) * 100}%`, background: color }} />
          </span>
        </li>
      ))}
    </ul>
  );
}

export function Cargando({ texto = "Cargando…" }: { texto?: string }) {
  return (
    <p className="flex items-center justify-center gap-2.5 px-4 py-12 text-sm text-muted-foreground">
      <Loader2 size={18} className="animate-spin" /> {texto}
    </p>
  );
}

/** El botón queda fijo abajo y lo que falta sale encima de él: si está tapado, se trae a la vista. */
function LoQueFalta({ texto }: { texto: string }) {
  const aqui = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    // Con llaves: los navegadores nuevos devuelven una promesa y React la tomaría como la limpieza.
    aqui.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [texto]);
  return (
    <div ref={aqui} className="px-6 pb-4">
      <Fallo texto={texto} />
    </div>
  );
}

/** El pie de un formulario: lo que falló, cancelar y guardar. */
export function PieFormulario({ guardando, texto, error, extra }: { guardando: boolean; texto: string; error?: string; extra?: React.ReactNode }) {
  return (
    <>
      {error && <LoQueFalta texto={error} />}
      <div className="pnl-hoja-pie flex justify-end gap-3 rounded-b-2xl border-t border-border bg-secondary/5 p-6">
        {extra}
        <button
          type="submit"
          disabled={guardando}
          className="flex items-center justify-center gap-2 rounded-lg bg-primary px-6 py-2 text-sm font-medium text-white transition-colors hover:bg-primary/90 disabled:opacity-70"
        >
          {guardando && <Loader2 size={16} className="animate-spin" />} {texto}
        </button>
      </div>
    </>
  );
}

export const ICONO = "p-1.5 rounded-lg transition-colors";

export function BotonIcono({ titulo, color = "text-secondary hover:bg-secondary/10", children, ...resto }: { titulo: string; color?: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" title={titulo} aria-label={titulo} className={cn(ICONO, color, "disabled:opacity-50")} {...resto}>
      {children}
    </button>
  );
}
