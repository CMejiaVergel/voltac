import * as React from "react";
import { X } from "lucide-react";
import { cn } from "../../utils";
import { ESTADO_ETIQUETA, type EstadoReunion } from "../tipos";

export async function pedir<T = Record<string, never>>(
  url: string,
  metodo = "GET",
  cuerpo?: unknown,
): Promise<({ success: true } & T) | { success: false; error: string }> {
  try {
    const r = await fetch(url, {
      method: metodo,
      headers: cuerpo ? { "Content-Type": "application/json" } : undefined,
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    });
    return await r.json();
  } catch {
    return { success: false, error: "No se pudo contactar al servidor." };
  }
}

const COLOR: Record<EstadoReunion, string> = {
  programada: "bg-blue-50 text-blue-700 border-blue-200",
  entrando: "bg-amber-50 text-amber-800 border-amber-300",
  sala_espera: "bg-amber-50 text-amber-800 border-amber-300",
  en_curso: "bg-red-50 text-red-700 border-red-300",
  procesando: "bg-amber-50 text-amber-800 border-amber-300",
  lista: "bg-emerald-50 text-emerald-700 border-emerald-300",
  error: "bg-red-50 text-red-700 border-red-300",
  cancelada: "bg-slate-50 text-slate-500 border-slate-300",
};

export function Estado({ estado }: { estado: EstadoReunion }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-xs font-semibold whitespace-nowrap", COLOR[estado])}>
      {estado === "en_curso" && <span className="w-1.5 h-1.5 rounded-full bg-red-600 motion-safe:animate-pulse" />}
      {ESTADO_ETIQUETA[estado]}
    </span>
  );
}

export const BOTON =
  "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed";
export const PRIMARIO = cn(BOTON, "bg-primary text-white hover:opacity-90");
export const SECUNDARIO = cn(BOTON, "border border-border bg-white hover:bg-muted");
export const CAMPO =
  "w-full rounded-xl border border-border bg-white px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary";

export function Aviso({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="text-destructive text-sm font-medium bg-destructive/10 border border-destructive/20 rounded-xl px-4 py-3">
      {children}
    </p>
  );
}

export function Modal({ titulo, onCerrar, children }: { titulo: string; onCerrar: () => void; children: React.ReactNode }) {
  const ref = React.useRef<HTMLDialogElement>(null);
  React.useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onClose={onCerrar}
      onClick={(e) => e.target === ref.current && ref.current?.close()}
      className="pnl-hoja m-auto w-[min(34rem,calc(100vw-2rem))] max-h-[90dvh] overflow-y-auto rounded-2xl bg-white p-0 text-foreground shadow-xl backdrop:bg-black/50"
    >
      <div className="pnl-hoja-cuerpo p-6">
        <div className="pnl-hoja-cab flex items-center justify-between gap-4 mb-4">
          <h2 className="text-lg font-bold">{titulo}</h2>
          <button type="button" data-cerrar aria-label="Cerrar" onClick={() => ref.current?.close()} className="p-1.5 rounded-lg hover:bg-muted">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
