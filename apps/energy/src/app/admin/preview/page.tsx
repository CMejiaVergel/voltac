"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

const PAGINAS = { "/": "Portada", "/servicios": "Servicios", "/proyectos": "Proyectos", "/noticias": "Blog", "/inversion": "Inversión", "/nosotros": "Nosotros", "/cotizar": "Cotizar", "/contacto": "Contacto" };

/** La página como la ve quien la visita, sin salir del panel. */
export default function PreviewPage() {
  const [pagina, setPagina] = React.useState("/");
  const [celular, setCelular] = React.useState(false);
  return (
    <div className="pnl-previa flex h-[calc(100vh-6rem)] flex-col gap-4">
      <div className="pnl-cartel flex shrink-0 flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-secondary">Vista previa</h1>
          <p className="text-secondary/60">La página, como la ve quien la visita.</p>
        </div>
        <a href={pagina} target="_blank" rel="noopener" className="inline-flex h-11 shrink-0 items-center rounded-lg bg-primary px-6 text-sm font-semibold text-white">Abrir aparte</a>
      </div>
      <div className="pnl-filtrar flex shrink-0 items-center gap-3">
        <select aria-label="Página" value={pagina} onChange={(e) => setPagina(e.target.value)} className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground">
          {Object.entries(PAGINAS).map(([ruta, nombre]) => <option key={ruta} value={ruta}>{nombre}</option>)}
        </select>
        <div className="pnl-segmentos pnl-solo-ancho flex overflow-hidden rounded-lg border border-border">
          {[false, true].map((c) => (
            <button key={String(c)} type="button" aria-pressed={celular === c} onClick={() => setCelular(c)} className={cn("px-4 py-2 text-sm font-medium", celular === c ? "bg-secondary text-white" : "text-muted-foreground")}>{c ? "Celular" : "Computador"}</button>
          ))}
        </div>
      </div>
      <iframe key={pagina} src={pagina} title={`Vista previa de ${PAGINAS[pagina as keyof typeof PAGINAS]}`} className={cn("isolate mx-auto min-h-0 w-full flex-1 rounded-2xl border border-border bg-white", celular && "max-w-[390px]")} />
    </div>
  );
}
