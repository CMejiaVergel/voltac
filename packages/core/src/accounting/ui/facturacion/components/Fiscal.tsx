"use client";

import * as React from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { CircleAlert, CircleCheck, Plus, RefreshCw, Trash2 } from "lucide-react";
import { pedir } from "../../../../pedir";
import { CAMPO, Campo } from "../../../../piezas";
import { MEDIOS_PAGO, dinero, totales, type Renglon } from "../../../comun";
import { CLASES_RETENCION, CONCEPTOS, sumaRetenciones, type ClaseRetencion, type Retencion } from "../../../impuestos";

export interface DatosFiscales {
  type: string;
  third_party_id: string;
  issue_date: string;
  currency: string;
  discount: number | string;
  items: Renglon[];
  concepto: string;
  retenciones: Retencion[];
  trm: string;
  clase: string;
  medio_pago: string;
  cufe: string;
}

interface Calculo {
  retenciones: Retencion[];
  porque: string[];
  falta: string[];
}

/**
 * Lo tributario de una factura: qué se vende, qué se retiene y por qué, cuánto llega al banco
 * y qué falta para poder mandarla a la DIAN.
 *
 * Las retenciones se calculan solas mientras nadie las toque. En una factura guardada mandan
 * las que tiene, hasta que se pida calcularlas otra vez.
 */
export function Fiscal({ bloqueado, guardada }: { bloqueado: boolean; guardada: boolean }) {
  const { control, register, setValue } = useFormContext<DatosFiscales>();
  const [tipo, tercero, fecha, moneda, descuento, items, concepto, retenciones, clase] = useWatch({
    control,
    name: ["type", "third_party_id", "issue_date", "currency", "discount", "items", "concepto", "retenciones", "clase"],
  });
  const emitida = tipo === "emitted";
  const [solas, setSolas] = React.useState(!guardada);
  const [calculo, setCalculo] = React.useState<Calculo | null>(null);
  const t = totales(items ?? [], descuento);
  const base = Math.round((t.total - t.tax_total) * 100) / 100;
  const lista = retenciones ?? [];
  const retenido = sumaRetenciones(lista);

  React.useEffect(() => {
    if (bloqueado) return;
    let vivo = true;
    const espera = setTimeout(() => {
      pedir<Calculo>("/api/accounting/retenciones", { metodo: "POST", datos: { type: tipo, third_party_id: tercero, fecha, concepto, base, iva: t.tax_total, total: t.total } }).then(
        (c) => {
          if (!vivo) return;
          setCalculo(c);
          if (solas) setValue("retenciones", concepto ? c.retenciones : []);
        },
        () => {},
      );
    }, 350);
    return () => {
      vivo = false;
      clearTimeout(espera);
    };
  }, [bloqueado, tipo, tercero, fecha, concepto, base, t.tax_total, t.total, solas, setValue]);

  const cambiar = (nuevas: Retencion[]) => {
    setSolas(false);
    setValue("retenciones", nuevas, { shouldDirty: true });
  };
  const poner = (i: number, cambio: Partial<Retencion>) =>
    cambiar(lista.map((r, j) => {
      if (j !== i) return r;
      const n = { ...r, ...cambio };
      return cambio.valor === undefined ? { ...n, valor: Math.round((n.base * n.tarifa) / 100) } : n;
    }));

  return (
    <section className="space-y-4 rounded-xl border border-border p-4">
      <div>
        <h4 className="text-sm font-semibold text-foreground">Impuestos y retenciones</h4>
        <p className="text-xs text-muted-foreground">
          {emitida ? "Lo que el cliente te descuenta y le entrega a la DIAN por ti. No es plata perdida: se resta de tu declaración." : "Lo que le descuentas al proveedor y le debes a la DIAN."}
        </p>
      </div>
      <fieldset disabled={bloqueado} className="grid min-w-0 grid-cols-2 gap-4 md:grid-cols-3">
        <Campo rotulo={emitida ? "¿Qué vendes?" : "¿Qué compras?"} className="col-span-2 md:col-span-1">
          <select {...register("concepto")} className={CAMPO}>
            <option value="">Elegir…</option>
            {CONCEPTOS.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
        </Campo>
        <Campo rotulo="Medio de pago">
          <select {...register("medio_pago")} className={CAMPO}>
            <option value="">Sin definir</option>
            {MEDIOS_PAGO.map((m) => <option key={m}>{m}</option>)}
          </select>
        </Campo>
        {moneda !== "COP" && (
          <Campo rotulo={`Pesos por cada ${moneda}`}>
            <input type="number" inputMode="decimal" min="0" step="any" placeholder="La TRM del día" {...register("trm")} onWheel={(e) => e.currentTarget.blur()} className={CAMPO} />
          </Campo>
        )}
      </fieldset>
      {moneda !== "COP" && <p className="text-xs text-muted-foreground">Sin la TRM, esta factura no se puede sumar a los estados financieros, que van en pesos.</p>}
      {!emitida && (
        <label className="flex min-h-10 items-center gap-3 text-sm">
          <input type="checkbox" checked={clase === "soporte"} disabled={bloqueado} onChange={(e) => setValue("clase", e.target.checked ? "soporte" : "", { shouldDirty: true })} className="h-4 w-4 shrink-0" />
          El proveedor no está obligado a facturar: es un documento soporte
        </label>
      )}

      {lista.length > 0 && (
        <ul className="divide-y divide-border border-y border-border">
          {lista.map((r, i) => (
            <li key={i} className="grid grid-cols-[1fr_5rem_7rem_2.25rem] items-center gap-2 py-2 text-sm">
              <select aria-label="Clase de retención" value={r.clase} disabled={bloqueado} onChange={(e) => poner(i, { clase: e.target.value as ClaseRetencion, base: e.target.value === "iva" ? t.tax_total : base })} className="min-w-0 bg-transparent text-foreground">
                {Object.entries(CLASES_RETENCION).map(([id, n]) => <option key={id} value={id}>{n}</option>)}
              </select>
              <label className="flex items-center gap-1">
                <input aria-label="Tarifa" type="number" min="0" max="100" step="any" value={r.tarifa || ""} disabled={bloqueado} onChange={(e) => poner(i, { tarifa: Number(e.target.value) })} onWheel={(e) => e.currentTarget.blur()} className="w-full min-w-0 rounded border border-border bg-background px-2 py-1 text-right" />%
              </label>
              <input aria-label="Valor retenido" type="number" min="0" step="any" value={r.valor || ""} disabled={bloqueado} onChange={(e) => poner(i, { valor: Number(e.target.value) })} onWheel={(e) => e.currentTarget.blur()} className="min-w-0 rounded border border-border bg-background px-2 py-1 text-right" />
              {!bloqueado && (
                <button type="button" aria-label="Quitar esta retención" onClick={() => cambiar(lista.filter((_, j) => j !== i))} className="grid h-9 place-items-center rounded text-destructive hover:bg-destructive/10"><Trash2 size={14} /></button>
              )}
            </li>
          ))}
        </ul>
      )}
      {concepto && calculo && (solas || !lista.length) && <p className="text-xs text-muted-foreground">{calculo.porque.join(" ")} Confírmalo con tu contador.</p>}
      {!bloqueado && (
        <div className="flex flex-wrap gap-x-5 gap-y-1">
          <button type="button" onClick={() => cambiar([...lista, { clase: "ica", concepto: "ReteICA", base, tarifa: 0, valor: 0 }])} className="flex min-h-9 items-center gap-1.5 text-sm font-medium text-primary hover:underline"><Plus size={15} /> Agregar retención</button>
          {!solas && <button type="button" onClick={() => setSolas(true)} className="flex min-h-9 items-center gap-1.5 text-sm font-medium text-primary hover:underline"><RefreshCw size={14} /> Calcularlas solas</button>}
        </div>
      )}

      <dl className="grid grid-cols-3 gap-3 border-t border-border pt-3 text-sm">
        {[["Total de la factura", t.total], ["Retenciones", -retenido], [emitida ? "Te llega al banco" : "Le pagas", t.total - retenido]].map(([k, v]) => (
          <div key={k}>
            <dt className="text-xs text-muted-foreground">{k}</dt>
            <dd className="font-bold tabular-nums text-foreground">{dinero(Number(v) || 0, moneda)}</dd>
          </div>
        ))}
      </dl>

      {emitida && (
        <details className="rounded-lg bg-secondary/5 px-4 py-3 text-sm">
          <summary className="cursor-pointer font-semibold text-foreground">Factura electrónica</summary>
          <div className="mt-3 space-y-3">
            <p className="text-muted-foreground">El PDF del panel informa el cobro. Ante la DIAN la factura existe cuando ella la valida; mientras se conecta, hazla en el facturador que uses y pega aquí su código.</p>
            {calculo && (calculo.falta.length ? (
              <ul className="space-y-1">
                {calculo.falta.map((x) => <li key={x} className="flex gap-2"><CircleAlert size={16} className="mt-0.5 shrink-0 text-amber-600" /> Falta {x}.</li>)}
              </ul>
            ) : (
              <p className="flex gap-2"><CircleCheck size={16} className="mt-0.5 shrink-0 text-green-600" /> Los datos están completos.</p>
            ))}
            <Campo rotulo="CUFE (el código que da la DIAN)">
              <input {...register("cufe")} className={CAMPO} />
            </Campo>
          </div>
        </details>
      )}
    </section>
  );
}
