"use client";

import * as React from "react";
import { FileCheck, Loader2 } from "lucide-react";
import { mensajeDe } from "../../../../dialogos";
import { cn } from "../../../../utils";
import { dinero } from "../../../comun";
import { pedir } from "../../../../pedir";
import { CAMPO, Campo, Fallo, Ventana } from "../../../../piezas";

interface Cotizacion {
  id: number;
  number: string;
  client_name: string | null;
  currency: string;
  total: number;
  invoiced_pct: number;
}

/**
 * De cotización aceptada a factura: toda de una vez o por partes. Un proyecto casi siempre
 * arranca con un anticipo y el resto se cobra contra entrega.
 */
export function Facturar({ q, alCerrar, alFacturar }: { q: Cotizacion; alCerrar: () => void; alFacturar: (factura: { id: number; number: string }) => void }) {
  const falta = Math.round((100 - q.invoiced_pct) * 100) / 100;
  const [pct, setPct] = React.useState(String(falta));
  const [guardando, setGuardando] = React.useState(false);
  const [fallo, setFallo] = React.useState("");
  const n = Number(pct);
  const vale = n > 0 && n <= falta;

  const opciones = [
    { valor: falta, texto: q.invoiced_pct > 0 ? `Lo que falta (${falta}%)` : "Toda" },
    ...[50, 30].filter((v) => v < falta).map((v) => ({ valor: v, texto: `${v}%` })),
  ];

  const facturar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (guardando || !vale) return;
    setGuardando(true);
    setFallo("");
    try {
      const f = await pedir(`/api/accounting/quotes/${q.id}/convert`, { metodo: "POST", datos: { pct: n } });
      alFacturar({ id: f.invoice_id, number: f.invoice_number });
    } catch (error) {
      setFallo(mensajeDe(error));
      setGuardando(false);
    }
  };

  return (
    <Ventana titulo={`Facturar ${q.number}`} detalle={q.client_name} ancho="max-w-md" alCerrar={alCerrar}>
      <form onSubmit={facturar}>
        <div className="pnl-hoja-cuerpo space-y-5 p-6">
          <p className="text-sm text-muted-foreground">
            Vale {dinero(q.total, q.currency)}. {q.invoiced_pct > 0 ? `Ya facturaste el ${q.invoiced_pct}%.` : "Puedes facturarla toda o por partes: un anticipo ahora y el resto al entregar."}
          </p>
          <div className="pnl-segmentos flex gap-2">
            {opciones.map((o) => (
              <button key={o.valor} type="button" aria-pressed={n === o.valor} onClick={() => setPct(String(o.valor))} className={cn("flex-1 rounded-lg border px-3 py-2 text-sm font-medium transition-colors", n === o.valor ? "border-secondary bg-secondary text-white" : "border-border text-foreground hover:bg-secondary/5")}>
                {o.texto}
              </button>
            ))}
          </div>
          <Campo rotulo="Porcentaje a facturar" error={pct && !vale ? `Escribe un número entre 1 y ${falta}.` : undefined}>
            <input type="number" inputMode="decimal" min="0" max={falta} step="any" value={pct} aria-invalid={!!pct && !vale} onChange={(e) => setPct(e.target.value)} onWheel={(e) => e.currentTarget.blur()} className={CAMPO} />
          </Campo>
          <div className="flex items-baseline justify-between gap-4 border-t border-border pt-4">
            <span className="text-sm text-muted-foreground">Valor de la factura</span>
            <strong className="text-xl tabular-nums text-foreground">{vale ? dinero((q.total * n) / 100, q.currency) : "—"}</strong>
          </div>
          {fallo && <Fallo texto={fallo} />}
        </div>
        <div className="pnl-hoja-pie flex justify-end rounded-b-2xl border-t border-border bg-secondary/5 p-6">
          <button type="submit" disabled={guardando || !vale} className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-sm font-semibold text-white transition-colors hover:bg-primary/90 disabled:opacity-60">
            {guardando ? <Loader2 size={16} className="animate-spin" /> : <FileCheck size={16} />} Crear y revisar la factura
          </button>
        </div>
      </form>
    </Ventana>
  );
}
