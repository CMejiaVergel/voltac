"use client";

import * as React from "react";
import { useFieldArray, useFormContext, useWatch } from "react-hook-form";
import { Plus, Trash2 } from "lucide-react";
import { IMPUESTOS, dinero, neto, totales, type Renglon } from "../../comun";
import { cn } from "../../../utils";
import { CAMPO } from "../../../piezas";

/** Lo que una cotización y una factura tienen en común dentro del formulario. */
export interface DatosDocumento {
  currency: string;
  discount: number | string;
  notes: string;
  terms: string;
  items: Renglon[];
}

export const RENGLON: Renglon = { description: "", quantity: 1, unit_price: "", discount_pct: "", tax_id: "" };

/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Los renglones de un documento guardado, listos para el formulario.
 *
 * Un error ya corregido dejó algunos documentos con su valor pero sin ítems. Se arma uno con
 * ese valor para que al guardar no quede en cero; la descripción toca escribirla otra vez.
 */
export function renglonesDe(doc: any): { items: Renglon[]; perdidos: boolean } {
  const items = (doc?.items ?? []).map((r: any) => ({
    description: r.description ?? "",
    quantity: r.quantity ?? 1,
    unit_price: r.unit_price || "",
    discount_pct: r.discount_pct || "",
    tax_id: String(r.tax_id ?? ""),
  }));
  if (items.length) return { items, perdidos: false };
  const iva = Math.round(((doc?.tax_total || 0) / (doc?.subtotal || 1)) * 100);
  return {
    items: [{ ...RENGLON, unit_price: doc?.subtotal || "", tax_id: iva === 19 ? "1" : iva === 5 ? "2" : "" }],
    perdidos: doc?.total > 0,
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

const CELDA = "w-full bg-transparent text-foreground focus:outline-none aria-invalid:text-red-700 aria-invalid:placeholder:text-red-700";
/** Con la rueda del ratón encima, un campo de número cambiaba solo el precio. */
const sinRueda = (e: React.WheelEvent<HTMLInputElement>) => e.currentTarget.blur();

/** `bloqueado`: los valores se ven pero no se tocan. Las notas y condiciones siguen abiertas. */
export function Renglones({ bloqueado = false }: { bloqueado?: boolean }) {
  const { control, register, formState } = useFormContext<DatosDocumento>();
  const { fields, append, remove } = useFieldArray({ control, name: "items" });
  const items = useWatch({ control, name: "items" }) ?? [];
  const descuento = useWatch({ control, name: "discount" });
  const moneda = useWatch({ control, name: "currency" });
  const t = totales(items, descuento);
  const plata = (n: number) => dinero(n, moneda);

  return (
    <>
      <fieldset disabled={bloqueado} className={cn("min-w-0 space-y-6", bloqueado && "opacity-80")}>
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h4 className="text-sm font-semibold text-foreground">Ítems</h4>
          {!bloqueado && (
            <button type="button" onClick={() => append(RENGLON)} className="flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
              <Plus size={15} /> Agregar ítem
            </button>
          )}
        </div>
        <div className="overflow-hidden rounded-xl border border-border">
          <table className="pnl-items w-full text-sm">
            <thead className="border-b border-border bg-secondary/5 text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2.5 text-left">Descripción</th>
                <th className="w-20 px-3 py-2.5 text-right">Cant.</th>
                <th className="w-36 px-3 py-2.5 text-right">Precio unitario</th>
                <th className="w-20 px-3 py-2.5 text-right">Dto. %</th>
                <th className="w-36 px-3 py-2.5 text-left">Impuesto</th>
                <th className="w-36 px-3 py-2.5 text-right">Subtotal</th>
                <th className="w-10"><span className="sr-only">Quitar</span></th>
              </tr>
            </thead>
            <tbody>
              {fields.map((f, i) => {
                const r = items[i] ?? f;
                const de = (campo: string) => `${campo} del ítem ${i + 1}`;
                return (
                  <tr key={f.id} className="border-b border-border last:border-0">
                    <td data-t="Descripción" className="px-3 py-2">
                      <input
                        {...register(`items.${i}.description`, { validate: (v) => !!v?.trim() || "Escribe la descripción" })}
                        aria-label={de("Descripción")}
                        aria-invalid={!!formState.errors.items?.[i]?.description}
                        placeholder="Qué se cobra"
                        className={CELDA}
                      />
                    </td>
                    <td data-t="Cant." className="px-3 py-2">
                      <input
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="any"
                        onWheel={sinRueda}
                        {...register(`items.${i}.quantity`, { validate: (v) => Number(v) > 0 || "Escribe la cantidad" })}
                        aria-label={de("Cantidad")}
                        aria-invalid={!!formState.errors.items?.[i]?.quantity}
                        className={`${CELDA} text-right`}
                      />
                    </td>
                    <td data-t="Precio unitario" className="px-3 py-2">
                      <input type="number" inputMode="decimal" min="0" step="any" placeholder="0" onWheel={sinRueda} {...register(`items.${i}.unit_price`)} aria-label={de("Precio")} className={`${CELDA} text-right`} />
                    </td>
                    <td data-t="Dto. %" className="px-3 py-2">
                      <input type="number" inputMode="decimal" min="0" max="100" step="any" placeholder="0" onWheel={sinRueda} {...register(`items.${i}.discount_pct`)} aria-label={de("Descuento")} className={`${CELDA} text-right`} />
                    </td>
                    <td data-t="Impuesto" className="px-3 py-2">
                      <select {...register(`items.${i}.tax_id`)} aria-label={de("Impuesto")} className={CELDA}>
                        {IMPUESTOS.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
                      </select>
                    </td>
                    <td data-t="Subtotal" className="px-3 py-2 text-right font-medium text-foreground">{plata(neto(r))}</td>
                    <td data-rol="quitar" className="px-3 py-2">
                      {fields.length > 1 && !bloqueado && (
                        <button type="button" aria-label={`Quitar el ítem ${i + 1}`} onClick={() => remove(i)} className="rounded p-1 text-destructive hover:bg-destructive/10">
                          <Trash2 size={14} />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex justify-end">
        <div className="pnl-total w-72 space-y-2">
          <div className="flex justify-between text-sm text-muted-foreground"><span>Subtotal</span><span>{plata(t.subtotal)}</span></div>
          <label className="flex items-center justify-between text-sm text-muted-foreground">
            <span>Descuento general (%)</span>
            <input type="number" inputMode="decimal" min="0" max="100" step="any" placeholder="0" onWheel={sinRueda} {...register("discount")} className="w-20 rounded border border-border bg-background px-2 py-0.5 text-right text-sm focus:outline-none" />
          </label>
          {Number(descuento) > 0 && (
            <div className="flex justify-between text-sm text-muted-foreground"><span>Descuento</span><span>-{plata((t.subtotal * Number(descuento)) / 100)}</span></div>
          )}
          <div className="flex justify-between text-sm text-muted-foreground"><span>IVA</span><span>{plata(t.tax_total)}</span></div>
          <div className="flex justify-between border-t border-border pt-2 text-base font-bold text-foreground"><span>Total</span><span className="text-primary">{plata(t.total)}</span></div>
        </div>
      </div>
      </fieldset>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Notas</span>
          <textarea {...register("notes")} rows={4} className={CAMPO} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Condiciones</span>
          <textarea {...register("terms")} rows={4} placeholder="Forma de pago, tiempos de entrega, garantía…" className={CAMPO} />
        </label>
      </div>
    </>
  );
}
