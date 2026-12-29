import type { Database } from "sqlite";
import { estadoPorPagos } from "./servidor";

/**
 * El ciclo de una venta: cotización → factura → pago → ingreso.
 *
 * Cada documento sabe de cuál viene, y el estado de uno sale de lo que pasa en el siguiente:
 * una cotización está facturada cuando sus facturas la cubren entera, y una factura está
 * pagada cuando sus pagos la cubren. Por eso esos estados se calculan aquí y no se ponen a mano.
 */

/** Lo que ya no se debe de una factura. Lo que el cliente retuvo también la cubre, aunque no llegue al banco. */
export const COBRADO = "SELECT COALESCE(SUM(p.amount + COALESCE(p.withheld, 0)), 0) FROM acc_payments p";

export async function pagadoDe(db: Database, factura: number | string): Promise<number> {
  const { pagado } = await db.get(`SELECT (${COBRADO} WHERE p.invoice_id = ?) AS pagado`, [factura]);
  return pagado;
}

/** Vuelve a mirar los pagos de una factura y le deja el estado que le toca. */
export async function cuadrarFactura(db: Database, id: number | string) {
  const f = await db.get("SELECT total, status FROM acc_invoices WHERE id = ?", [id]);
  const paid = await pagadoDe(db, id);
  // Al quitar el último pago deja de estar pagada, pero ya había salido.
  const status = estadoPorPagos(f.status === "Pagada" ? "Enviada" : f.status, f.total, paid);
  await db.run("UPDATE acc_invoices SET status = ? WHERE id = ?", [status, id]);
  return { status, paid, balance: Math.max(0, f.total - paid) };
}

/** Qué parte de una cotización ya está en facturas, de 0 a 100. */
export async function facturadoDe(db: Database, cotizacion: number | string): Promise<number> {
  const { pct } = await db.get(
    "SELECT COALESCE(SUM(quote_pct), 0) AS pct FROM acc_invoices WHERE quote_id = ? AND status != 'Anulada'",
    [cotizacion],
  );
  // A dos decimales: tres tercios escritos a mano suman 99,99999.
  return Math.min(100, Math.round(pct * 100) / 100);
}

/** Facturada entera, se cierra. Si se anula una de sus facturas, vuelve a estar por facturar. */
export async function cuadrarCotizacion(db: Database, id: number | string | null): Promise<void> {
  if (!id) return;
  const pct = await facturadoDe(db, id);
  const ultima = await db.get("SELECT id FROM acc_invoices WHERE quote_id = ? AND status != 'Anulada' ORDER BY id DESC LIMIT 1", [id]);
  await db.run("UPDATE acc_quotes SET status = ?, converted_invoice_id = ? WHERE id = ? AND status IN ('Aceptada', 'Convertida')", [
    pct >= 100 ? "Convertida" : "Aceptada",
    ultima?.id ?? null,
    id,
  ]);
}
