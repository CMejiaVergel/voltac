"use client";

import * as React from "react";
import { AlertCircle, Check, Loader2 } from "lucide-react";
import { cn } from "./utils";

/**
 * Preguntas y avisos del panel.
 *
 * Reemplazan a `confirm`, `prompt` y `alert`. Los del navegador salen con otra letra y con la
 * dirección del sitio encima, no dicen qué va a pasar con cada botón, y `prompt` deja la
 * contraseña a la vista de quien esté al lado.
 *
 * Se llaman igual de fácil, desde cualquier función:
 *
 *     if (!(await confirmar({ titulo: "¿Anular la factura?", aceptar: "Anular" }))) return;
 *     avisar("Factura anulada.");
 *
 * `Dialogos` es quien los pinta y va una sola vez, en el armazón del panel.
 */

interface Pregunta {
  titulo: string;
  texto?: React.ReactNode;
  /** Un verbo que diga lo que pasa: «Anular», «Convertir en factura». */
  aceptar: string;
  peligro?: boolean;
  campo?: {
    etiqueta: string;
    tipo?: "text" | "password" | "url" | "date";
    valor?: string;
    ayuda?: string;
    minimo?: number;
    /** En vez de escribir, se elige una de estas. */
    opciones?: string[];
    /** Se puede aceptar sin escribir nada. */
    vacio?: boolean;
  };
  /**
   * Lo que se hace al aceptar. Si devuelve un texto, algo falló: se muestra ahí mismo y la
   * ventana sigue abierta para corregir —una contraseña mal escrita, por ejemplo—.
   */
  hacer?: (valor: string) => Promise<string | void | undefined>;
}

type Abierta = Pregunta & { responder: (valor: string | null) => void };
type Tono = "bien" | "mal";

let mostrar: ((p: Abierta) => void) | null = null;
let decir: ((texto: string, tono: Tono) => void) | null = null;

function abrir(p: Pregunta): Promise<string | null> {
  return new Promise((responder, fallar) => {
    if (!mostrar) return fallar(new Error("Falta poner <Dialogos /> en el armazón del panel."));
    mostrar({ ...p, responder });
  });
}

/** Pregunta de sí o no. Con `hacer`, devuelve `true` cuando de verdad se hizo. */
export async function confirmar(p: Omit<Pregunta, "campo">): Promise<boolean> {
  return (await abrir(p)) !== null;
}

/** Pide un dato. `null` si la persona se arrepiente. */
export function preguntar(p: Pregunta & Required<Pick<Pregunta, "campo">>): Promise<string | null> {
  return abrir(p);
}

/** Pide la contraseña para algo que no se puede deshacer. */
export async function confirmarConClave(p: Omit<Pregunta, "campo"> & Required<Pick<Pregunta, "hacer">>): Promise<boolean> {
  return (await abrir({ peligro: true, ...p, campo: { etiqueta: "Tu contraseña del panel", tipo: "password" } })) !== null;
}

/** Un aviso corto que se va solo. */
export function avisar(texto: string, tono: Tono = "bien"): void {
  decir?.(texto, tono);
}

/** El mensaje de un error cualquiera, para mostrarlo. */
export function mensajeDe(error: unknown): string {
  return error instanceof Error && error.message ? error.message : "Algo falló. Intenta de nuevo.";
}

const CAMPO =
  "mt-1.5 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30";
const BOTON = "inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold transition-colors disabled:opacity-60 sm:flex-none";

function Ventana({ p, cerrar }: { p: Abierta; cerrar: () => void }) {
  const ref = React.useRef<HTMLDialogElement>(null);
  const [valor, setValor] = React.useState(p.campo?.valor ?? "");
  const [error, setError] = React.useState("");
  const [ocupada, setOcupada] = React.useState(false);
  const id = React.useId();

  React.useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    d?.querySelector<HTMLElement>("[data-primero]")?.focus();
  }, []);

  const terminar = (respuesta: string | null) => {
    p.responder(respuesta);
    cerrar();
  };

  const falta = p.campo && !p.campo.vacio && valor.trim().length < (p.campo.minimo ?? 1);

  const aceptar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (ocupada || falta) return;
    if (!p.hacer) return terminar(valor);
    setOcupada(true);
    setError("");
    const fallo = await p.hacer(valor).catch(mensajeDe);
    if (!fallo) return terminar(valor);
    setError(fallo);
    setOcupada(false);
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby={`${id}-titulo`}
      onCancel={(e) => {
        e.preventDefault();
        if (!ocupada) terminar(null);
      }}
      onClick={(e) => {
        // El borde blanco de la ventana también es el `dialog`: solo cierra lo que caiga por fuera.
        const r = e.currentTarget.getBoundingClientRect();
        const fuera = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
        if (e.target === e.currentTarget && fuera && !ocupada) terminar(null);
      }}
      className="pnl-hoja pnl-hoja--aviso pnl-pregunta m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-border bg-card p-6 text-foreground shadow-2xl backdrop:bg-black/60"
    >
      <form onSubmit={aceptar}>
        <h2 id={`${id}-titulo`} className="text-lg font-bold">
          {p.titulo}
        </h2>
        {p.texto && <div className="mt-2 text-sm text-muted-foreground">{p.texto}</div>}
        {p.campo && (
          <label className="mt-4 block text-sm font-medium">
            {p.campo.etiqueta}
            {p.campo.opciones ? (
              <select data-primero value={valor} onChange={(e) => setValor(e.target.value)} className={CAMPO}>
                <option value="">Elige una</option>
                {p.campo.opciones.map((o) => <option key={o}>{o}</option>)}
              </select>
            ) : (
              <input
                data-primero
                type={p.campo.tipo ?? "text"}
                autoComplete={p.campo.tipo === "password" ? "current-password" : "off"}
                value={valor}
                onChange={(e) => setValor(e.target.value)}
                className={CAMPO}
              />
            )}
            {p.campo.ayuda && <span className="mt-1.5 block text-xs font-normal text-muted-foreground">{p.campo.ayuda}</span>}
          </label>
        )}
        {error && (
          <p role="alert" className="mt-4 flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700">
            <AlertCircle size={17} className="mt-0.5 shrink-0" /> {error}
          </p>
        )}
        <div className="mt-6 flex justify-end gap-2.5">
          <button
            type="button"
            data-cerrar
            data-primero={p.peligro && !p.campo ? "" : undefined}
            disabled={ocupada}
            onClick={() => terminar(null)}
            className={cn(BOTON, "border border-border text-foreground hover:bg-muted")}
          >
            Cancelar
          </button>
          <button
            type="submit"
            data-primero={p.peligro || p.campo ? undefined : ""}
            disabled={ocupada || falta}
            className={cn(BOTON, "text-white", p.peligro ? "bg-destructive hover:bg-destructive/90" : "bg-primary hover:bg-primary/90")}
          >
            {ocupada && <Loader2 size={17} className="animate-spin" />}
            {p.aceptar}
          </button>
        </div>
      </form>
    </dialog>
  );
}

export function Dialogos() {
  const [cola, setCola] = React.useState<(Abierta & { clave: number })[]>([]);
  const [avisos, setAvisos] = React.useState<{ clave: number; texto: string; tono: Tono }[]>([]);

  React.useEffect(() => {
    let clave = 0;
    mostrar = (p) => setCola((c) => [...c, { ...p, clave: ++clave }]);
    decir = (texto, tono) => {
      const mia = ++clave;
      setAvisos((a) => [...a.slice(-2), { clave: mia, texto, tono }]);
      // Un error se deja más rato: hay que alcanzar a leerlo y hacer algo.
      window.setTimeout(() => setAvisos((a) => a.filter((x) => x.clave !== mia)), tono === "mal" ? 8000 : 3500);
    };
    return () => {
      mostrar = null;
      decir = null;
    };
  }, []);

  return (
    <>
      {cola[0] && <Ventana key={cola[0].clave} p={cola[0]} cerrar={() => setCola((c) => c.slice(1))} />}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--abajo,5.5rem)+0.75rem)] z-[95] flex flex-col items-center gap-2 px-4 md:bottom-7"
      >
        {avisos.map((a) => (
          <p
            key={a.clave}
            className={cn(
              "pnl-aviso pointer-events-auto flex max-w-md items-start gap-2.5 rounded-lg px-4 py-3 text-sm font-medium text-white shadow-xl",
              a.tono === "mal" ? "bg-[#970930]" : "bg-[#12132b]",
            )}
          >
            {a.tono === "mal" ? <AlertCircle size={18} className="mt-px shrink-0" /> : <Check size={18} className="mt-px shrink-0 text-[#f4df5f]" />}
            {a.texto}
          </p>
        ))}
      </div>
    </>
  );
}
