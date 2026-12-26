"use client";

import * as React from "react";
import { Download } from "lucide-react";
import { hoy, verInstante } from "../fechas";
import { Buscador, contiene } from "../piezas";
import { cn } from "../utils";
import { EVENTOS, origenDe, type Evento } from "./types";

const COLOR: Record<string, string> = {
  page_view: "bg-blue-100 text-blue-700 border-blue-200",
  time_spent: "bg-gray-100 text-gray-600 border-gray-200",
  click_cotizar: "bg-green-100 text-green-700 border-green-200",
};
const quedo = (e: Evento) => (!e.duration ? "" : e.duration < 60 ? `${e.duration} s` : `${Math.round(e.duration / 60)} min`);

/** Lo último que pasó en la página, una línea por cada cosa. */
export function AnalyticsTable({ eventos }: { eventos: Evento[] }) {
  const [busca, setBusca] = React.useState("");
  const visibles = eventos.filter((e) => contiene(busca, e.path, EVENTOS[e.event], origenDe(e.referrer)));

  const descargar = () => {
    const filas = [["Fecha", "Qué pasó", "Página", "Llegó de", "Segundos"], ...visibles.map((e) => [verInstante(e.at), EVENTOS[e.event] ?? e.event, e.path ?? "", origenDe(e.referrer), e.duration || ""])];
    // La marca del comienzo le dice a Excel que lleva tildes.
    const csv = "\ufeff" + filas.map((f) => f.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const enlace = Object.assign(document.createElement("a"), { href: url, download: `visitas-${hoy()}.csv` });
    enlace.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold text-foreground">Lo último que pasó</h2>
      <div className="pnl-filtrar flex flex-col gap-3 sm:flex-row sm:items-center">
        <Buscador valor={busca} alCambiar={setBusca} pista="Buscar por página u origen" />
        <button type="button" onClick={descargar} disabled={!visibles.length} className="inline-flex items-center justify-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-secondary/5 disabled:opacity-50">
          <Download size={16} /> Descargar
        </button>
      </div>
      <div className="pnl-marco max-h-[32rem] overflow-auto rounded-2xl border border-border bg-white shadow-sm">
        <table className="pnl-tabla w-full text-left text-sm">
          <thead className="sticky top-0 z-10 border-b border-border bg-white text-xs font-medium text-muted-foreground">
            <tr><th className="p-4">Fecha</th><th className="p-4">Qué pasó</th><th className="p-4">Página</th><th className="p-4">Llegó de</th><th className="p-4">Se quedó</th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {visibles.length === 0 && <tr><td colSpan={5} className="p-10 text-center text-muted-foreground">{eventos.length ? "Nada coincide." : "Nadie ha entrado en estos días."}</td></tr>}
            {visibles.map((e) => (
              <tr key={e.id}>
                <td data-rol="clave" className="whitespace-nowrap p-4 text-muted-foreground">{verInstante(e.at, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</td>
                <td data-rol="estado" className="p-4"><span className={cn("whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium", COLOR[e.event])}>{EVENTOS[e.event] ?? e.event}</span></td>
                <td data-rol="titulo" className="break-all p-4 font-medium text-foreground">{e.path}</td>
                <td data-t="Llegó de" className="p-4 text-muted-foreground">{origenDe(e.referrer)}</td>
                <td data-t="Se quedó" className="p-4 tabular-nums">{quedo(e) || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
