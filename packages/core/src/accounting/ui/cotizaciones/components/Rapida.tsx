"use client";

import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import { avisar, mensajeDe } from "../../../../dialogos";
import { hoy, sumarDias } from "../../../../fechas";
import { pedir } from "../../../../pedir";
import { CAMPO, Campo, PieFormulario, Ventana } from "../../../../piezas";
import { dinero, totales } from "../../../comun";
import { Tercero } from "../../documento/Tercero";

/** Una cotización con lo mínimo: para quién, qué y cuánto. Lo demás se completa después si hace falta. */
export function Rapida({ alCerrar, alCrear }: { alCerrar: () => void; alCrear: (id: number) => void }) {
  const [cliente, setCliente] = React.useState("");
  const [filas, setFilas] = React.useState([{ que: "", valor: "" }]);
  const [iva, setIva] = React.useState("1");
  const [dias, setDias] = React.useState("15");
  const [error, setError] = React.useState("");
  const [guardando, setGuardando] = React.useState(false);
  const items = filas.filter((f) => f.que.trim()).map((f) => ({ description: f.que.trim(), quantity: 1, unit_price: f.valor, discount_pct: "", tax_id: iva }));
  const t = totales(items);
  const poner = (i: number, c: Partial<(typeof filas)[0]>) => setFilas((v) => v.map((f, j) => (j === i ? { ...f, ...c } : f)));

  const crear = async (e: React.FormEvent) => {
    e.preventDefault();
    if (guardando) return;
    if (!cliente) return setError("Elige el cliente.");
    if (!items.length || !(t.total > 0)) return setError("Escribe qué ofreces y cuánto vale.");
    setGuardando(true);
    setError("");
    try {
      const ajustes = await pedir("/api/accounting/settings").catch(() => ({}));
      const q = await pedir("/api/accounting/quotes", { metodo: "POST", datos: { client_id: cliente, issue_date: hoy(), expiry_date: sumarDias(hoy(), Number(dias)), currency: "COP", items, terms: ajustes.condiciones_cotizacion ?? "", status: "Borrador" } });
      avisar(`Cotización ${q.number} creada.`);
      alCrear(q.id);
      alCerrar();
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Ventana titulo="Cotización rápida" detalle="Para quién, qué y cuánto." cambios={!!cliente || !!filas[0].que} ancho="max-w-xl" alCerrar={alCerrar}>
      <form onSubmit={crear}>
        <div className="pnl-hoja-cuerpo space-y-5 p-6">
          <Tercero emitida valor={cliente} alElegir={setCliente} />
          <div className="space-y-2">
            <p className="text-sm font-medium">Qué le ofreces</p>
            {filas.map((f, i) => (
              <div key={i} className="flex gap-2">
                <input aria-label={`Qué ofreces, ${i + 1}`} placeholder="Página web, instalación, mantenimiento…" value={f.que} onChange={(e) => poner(i, { que: e.target.value })} className={CAMPO} />
                <input aria-label={`Valor, ${i + 1}`} placeholder="Valor" type="number" inputMode="decimal" min="0" step="any" value={f.valor} onChange={(e) => poner(i, { valor: e.target.value })} onWheel={(e) => e.currentTarget.blur()} className={`${CAMPO} max-w-36 text-right`} />
                {filas.length > 1 && <button type="button" aria-label={`Quitar ${i + 1}`} onClick={() => setFilas((v) => v.filter((_, j) => j !== i))} className="shrink-0 rounded p-2 text-destructive hover:bg-destructive/10"><Trash2 size={15} /></button>}
              </div>
            ))}
            <button type="button" onClick={() => setFilas((v) => [...v, { que: "", valor: "" }])} className="flex min-h-9 items-center gap-1.5 text-sm font-medium text-primary hover:underline"><Plus size={15} /> Agregar otro</button>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Campo rotulo="IVA">
              <select value={iva} onChange={(e) => setIva(e.target.value)} className={CAMPO}>
                <option value="1">Sumarle el 19%</option>
                <option value="">Sin IVA</option>
              </select>
            </Campo>
            <Campo rotulo="Válida por">
              <select value={dias} onChange={(e) => setDias(e.target.value)} className={CAMPO}>{["8", "15", "30", "60"].map((d) => <option key={d} value={d}>{d} días</option>)}</select>
            </Campo>
          </div>
          <p className="flex items-baseline justify-between border-t border-border pt-3 font-bold"><span>Total</span><span className="text-lg text-primary">{dinero(t.total)}</span></p>
        </div>
        <PieFormulario guardando={guardando} texto="Crear cotización" error={error} />
      </form>
    </Ventana>
  );
}
