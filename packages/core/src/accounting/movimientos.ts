import { esDia, hoy } from "../fechas";
import { DE_UN_PAGO, ESTADOS_MOVIMIENTO } from "./comun";
import { Aviso } from "./servidor";

/** Los ingresos y egresos, y de qué factura vienen los que nacieron de un pago. */
export const MOVIMIENTOS = `
  SELECT t.*, a.code AS account_code, a.name AS account_name, i.id AS invoice_id, i.number AS invoice_number, i.type AS invoice_type
  FROM acc_transactions t
  LEFT JOIN acc_accounts a ON a.id = t.account_id
  LEFT JOIN acc_payments p ON t.reference_type = '${DE_UN_PAGO}' AND p.id = CAST(t.reference_id AS INTEGER)
  LEFT JOIN acc_invoices i ON i.id = p.invoice_id`;

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Revisa lo que llega; lo que falte se queda como estaba. */
export function leerMovimiento(d: Record<string, any>, base: Record<string, any> = {}) {
  const m = { ...base, ...Object.fromEntries(Object.entries(d).filter(([, v]) => v !== undefined)) } as Record<string, any>;
  if (!["Ingreso", "Egreso"].includes(m.type)) throw new Aviso("Falta decir si es un ingreso o un egreso.");
  if (!esDia(m.date)) throw new Aviso("Falta la fecha.");
  if (!(Number(m.amount) > 0)) throw new Aviso("El valor tiene que ser mayor que cero.");
  const description = String(m.description ?? "").trim();
  if (!description) throw new Aviso("Escribe el concepto.");
  const status = ESTADOS_MOVIMIENTO.includes(m.status) ? (m.status as string) : "Completado";
  if (status === "Completado" && m.date.slice(0, 10) > hoy()) throw new Aviso("Esa fecha todavía no llega. Déjalo como pendiente.");
  return {
    type: m.type as string,
    date: m.date.slice(0, 10) as string,
    amount: Number(m.amount),
    currency: String(m.currency || "COP"),
    account_id: Number(m.account_id) || null,
    description,
    payment_method: String(m.payment_method ?? ""),
    status,
    notes: String(m.notes ?? ""),
  };
}

/** El que nació de un pago se corrige desde la factura: cambiarlo aquí la dejaría con otro valor. */
export function exigirSuelto(m: Record<string, any>): void {
  if (m.reference_type !== DE_UN_PAGO) return;
  throw new Aviso(
    m.invoice_number
      ? `Viene del pago de la factura ${m.invoice_number}. Corrígelo desde esa factura.`
      : "Era de un pago que ya se quitó de su factura.",
    409,
  );
}
/* eslint-enable @typescript-eslint/no-explicit-any */
