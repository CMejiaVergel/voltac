"use client";

import React, { useState, useEffect, useRef } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { X, Loader2, Plus, Trash2, AlertCircle } from "lucide-react";
import { cn } from "../../../../utils";

const TAX_RATES: Record<string, number> = { "1": 19, "2": 5, "3": 0 };
const TAX_OPTIONS = [
  { id: "", label: "Sin impuesto" },
  { id: "1", label: "IVA 19%" },
  { id: "2", label: "IVA 5%" },
  { id: "3", label: "Excluido 0%" },
];

const fmt = (n: number) =>
  new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", minimumFractionDigits: 0 }).format(n);

interface QuoteItem {
  description: string;
  quantity: number;
  unit_price: number;
  discount_pct: number;
  tax_id: string;
}

interface QuoteFormData {
  client_id: string;
  issue_date: string;
  expiry_date: string;
  currency: string;
  discount: number;
  status: string;
  items: QuoteItem[];
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  initialData?: any;
}

export function QuoteModal({ isOpen, onClose, onSuccess, initialData }: Props) {
  const isEditing = !!initialData;
  const [clients, setClients] = useState<any[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [saveError, setSaveError] = useState("");
  const submittedRef = useRef(false); // prevent double-submit
  const defaultItem: QuoteItem = { description: "", quantity: 1, unit_price: 0, discount_pct: 0, tax_id: "" };

  const { register, handleSubmit, control, watch, reset } = useForm<QuoteFormData>({
    defaultValues: {
      client_id: "", issue_date: new Date().toISOString().split("T")[0],
      expiry_date: "", currency: "COP", discount: 0, status: "Borrador",
      items: [defaultItem],
    },
  });

  const { fields, append, remove } = useFieldArray({ control, name: "items" });
  const watchedItems = watch("items");
  const watchedDiscount = Number(watch("discount")) || 0;

  const subtotal = watchedItems.reduce((acc, item) => {
    const base = (Number(item.quantity) || 0) * (Number(item.unit_price) || 0);
    return acc + base * (1 - (Number(item.discount_pct) || 0) / 100);
  }, 0);

  const taxTotal = watchedItems.reduce((acc, item) => {
    const base = (Number(item.quantity) || 0) * (Number(item.unit_price) || 0);
    const afterDiscount = base * (1 - (Number(item.discount_pct) || 0) / 100);
    const taxRate = item.tax_id ? TAX_RATES[item.tax_id] || 0 : 0;
    return acc + afterDiscount * (taxRate / 100);
  }, 0);

  const globalDiscount = subtotal * (watchedDiscount / 100);
  const total = subtotal + taxTotal - globalDiscount;

  useEffect(() => {
    if (!isOpen) { submittedRef.current = false; setSaveError(""); return; }
    fetch("/api/accounting/clients").then(r => r.json()).then(j => {
      if (j.success) setClients(j.data.filter((c: any) => c.is_active));
    });
    if (initialData) {
      reset({ ...initialData, client_id: String(initialData.client_id), items: initialData.items?.length ? initialData.items : [defaultItem] });
    } else {
      reset({ client_id: "", issue_date: new Date().toISOString().split("T")[0], expiry_date: "", currency: "COP", discount: 0, status: "Borrador", items: [defaultItem] });
    }
  }, [isOpen, initialData, reset]);

  if (!isOpen) return null;

  const onSubmit = async (data: QuoteFormData) => {
    // Prevent double-submit (protects against "error but saved" scenario)
    if (submittedRef.current || isSubmitting) return;
    submittedRef.current = true;
    setIsSubmitting(true);
    setSaveError("");
    const payload = { ...data, subtotal, tax_total: taxTotal, total, discount: Number(data.discount) || 0 };
    const url = isEditing ? `/api/accounting/quotes/${initialData.id}` : "/api/accounting/quotes";
    const method = isEditing ? "PUT" : "POST";
    try {
      const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const json = await res.json().catch(() => ({}));
      if (res.ok || json?.success) {
        onSuccess();
        onClose();
      } else {
        // Show inline error but DON'T reset submittedRef (prevents duplicate on retry)
        setSaveError(json?.error || "Error al guardar. Recarga la página para verificar.");
        setIsSubmitting(false);
        // Allow retry only for true validation errors (4xx), not server errors
        if (res.status < 500) submittedRef.current = false;
      }
    } catch {
      setSaveError("Error de conexión. Verifica la red e intenta de nuevo.");
      setIsSubmitting(false);
      submittedRef.current = false;
    }
  };

  return (
    <div className="pnl-fondo fixed inset-0 bg-black/60 z-50 flex items-start justify-center p-4 backdrop-blur-sm overflow-y-auto">
      <div className="pnl-hoja bg-card w-full max-w-4xl rounded-2xl border border-border shadow-2xl my-4">
        <div className="pnl-hoja-cab flex items-center justify-between p-6 border-b border-border">
          <h3 className="text-xl font-bold text-foreground">{isEditing ? "Editar" : "Nueva"} Cotización</h3>
          <button data-cerrar aria-label="Cerrar" onClick={onClose} className="p-2 hover:bg-secondary/10 rounded-full"><X size={20} className="text-muted-foreground" /></button>
        </div>

        <form id="quote-form" onSubmit={handleSubmit(onSubmit)}>
          <div className="pnl-hoja-cuerpo p-6 space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="md:col-span-2">
                <label className="block text-sm font-medium mb-1">Cliente *</label>
                <select {...register("client_id", { required: true })} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none text-foreground">
                  <option value="">Seleccionar cliente...</option>
                  {clients.map(c => <option key={c.id} value={String(c.id)}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Estado</label>
                <select {...register("status")} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none text-foreground">
                  {["Borrador", "Enviada", "Aceptada", "Rechazada"].map(s => <option key={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Moneda</label>
                <select {...register("currency")} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none text-foreground">
                  <option>COP</option><option>USD</option><option>EUR</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Fecha Emisión *</label>
                <input type="date" {...register("issue_date", { required: true })} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Válida Hasta *</label>
                <input type="date" {...register("expiry_date", { required: true })} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none" />
              </div>
            </div>

            {/* Items */}
            <div>
              <div className="flex justify-between items-center mb-3">
                <h4 className="font-semibold text-sm text-foreground">Ítems</h4>
                <button type="button" onClick={() => append(defaultItem)} className="flex items-center gap-1.5 text-primary text-sm font-medium hover:underline">
                  <Plus size={15} /> Agregar ítem
                </button>
              </div>
              <div className="border border-border rounded-xl overflow-hidden">
                <table className="pnl-items w-full text-sm">
                  <thead className="bg-secondary/5 border-b border-border text-muted-foreground text-xs">
                    <tr>
                      <th className="px-3 py-2.5 text-left">Descripción</th>
                      <th className="px-3 py-2.5 text-right w-20">Cant.</th>
                      <th className="px-3 py-2.5 text-right w-32">Precio Unit.</th>
                      <th className="px-3 py-2.5 text-right w-20">Dto%</th>
                      <th className="px-3 py-2.5 text-left w-36">Impuesto</th>
                      <th className="px-3 py-2.5 text-right w-32">Subtotal</th>
                      <th className="w-10"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {fields.map((field, idx) => {
                      const qty = Number(watchedItems[idx]?.quantity) || 0;
                      const price = Number(watchedItems[idx]?.unit_price) || 0;
                      const dto = Number(watchedItems[idx]?.discount_pct) || 0;
                      const taxId = watchedItems[idx]?.tax_id;
                      const taxRate = taxId ? TAX_RATES[taxId] || 0 : 0;
                      const lineTotal = qty * price * (1 - dto / 100) * (1 + taxRate / 100);
                      return (
                        <tr key={field.id} className="border-b border-border last:border-0">
                          <td data-t="Descripción" className="px-3 py-2"><input {...register(`items.${idx}.description`)} placeholder="Ej. Consultoría" className="w-full bg-transparent focus:outline-none text-foreground" /></td>
                          <td data-t="Cant." className="px-3 py-2"><input type="number" min="0.01" step="0.01" {...register(`items.${idx}.quantity`)} className="w-full bg-transparent focus:outline-none text-right text-foreground" /></td>
                          <td data-t="Precio unitario" className="px-3 py-2"><input type="number" min="0" {...register(`items.${idx}.unit_price`)} className="w-full bg-transparent focus:outline-none text-right text-foreground" /></td>
                          <td data-t="Dto. %" className="px-3 py-2"><input type="number" min="0" max="100" {...register(`items.${idx}.discount_pct`)} className="w-full bg-transparent focus:outline-none text-right text-foreground" /></td>
                          <td data-t="Impuesto" className="px-3 py-2">
                            <select {...register(`items.${idx}.tax_id`)} className="w-full bg-transparent focus:outline-none text-sm text-foreground">
                              {TAX_OPTIONS.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
                            </select>
                          </td>
                          <td data-t="Subtotal" className="px-3 py-2 text-right font-medium text-foreground">{fmt(lineTotal)}</td>
                          <td data-rol="quitar" className="px-3 py-2">
                            {fields.length > 1 && <button type="button" aria-label="Quitar ítem" onClick={() => remove(idx)} className="text-destructive hover:bg-destructive/10 p-1 rounded"><Trash2 size={14} /></button>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Totals */}
            <div className="flex justify-end">
              <div className="pnl-total w-72 space-y-2">
                <div className="flex justify-between text-sm text-muted-foreground"><span>Subtotal</span><span>{fmt(subtotal)}</span></div>
                <div className="flex justify-between text-sm text-muted-foreground items-center">
                  <span>Descuento global (%)</span>
                  <input type="number" min="0" max="100" {...register("discount")} className="w-20 bg-background border border-border rounded px-2 py-0.5 text-sm text-right focus:outline-none" />
                </div>
                <div className="flex justify-between text-sm text-muted-foreground"><span>IVA</span><span>{fmt(taxTotal)}</span></div>
                <div className="flex justify-between font-bold text-foreground text-base border-t border-border pt-2"><span>Total</span><span className="text-primary">{fmt(total)}</span></div>
              </div>
            </div>
          </div>

          {/* Error inline */}
          {saveError && (
            <div className="mx-6 mb-4 flex items-start gap-2 bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl">
              <AlertCircle size={15} className="shrink-0 mt-0.5" />
              <span>{saveError}</span>
            </div>
          )}

          <div className="pnl-hoja-pie p-6 border-t border-border flex justify-end gap-3 bg-secondary/5 rounded-b-2xl">
            <button onClick={onClose} type="button" className="px-4 py-2 text-sm font-medium border border-border rounded-lg hover:bg-background transition-colors text-foreground">Cancelar</button>
            <button type="submit" disabled={isSubmitting || (submittedRef.current && !saveError)}
              className="flex items-center gap-2 px-6 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-70">
              {isSubmitting && <Loader2 size={16} className="animate-spin" />} Guardar Cotización
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
