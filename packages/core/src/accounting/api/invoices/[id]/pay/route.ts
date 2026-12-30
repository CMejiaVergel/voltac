import { getDB } from "../../../../../db";
import { DE_UN_PAGO, dinero } from "../../../../comun";
import { cuadrarFactura } from "../../../../ciclo";
import { registrarPago } from "../../../../documentos";
import { Aviso, anotar, cuerpo, enTransaccion, exigirAbierto, responder, type Contexto } from "../../../../servidor";

export const GET = responder("No se pudieron cargar los pagos.", async (_req, { params }: Contexto) => {
  const { id } = await params;
  const db = await getDB();
  return db.all("SELECT * FROM acc_payments WHERE invoice_id = ? ORDER BY date DESC, id DESC", [id]);
});

export const POST = responder("No se pudo registrar el pago.", async (req, { params }: Contexto) => registrarPago((await params).id, await cuerpo(req)));

/** Quita un pago mal anotado y, si había dejado su ingreso o egreso, también lo anula. */
export const DELETE = responder("No se pudo quitar el pago.", async (req, { params }: Contexto) => {
  const { id } = await params;
  const pago = new URL(req.url).searchParams.get("pago");
  const { que, ...estado } = await enTransaccion(async (db) => {
    const p = await db.get(
      "SELECT p.date, p.amount + COALESCE(p.withheld, 0) AS valor, i.number, i.currency FROM acc_payments p JOIN acc_invoices i ON i.id = p.invoice_id WHERE p.id = ? AND i.id = ?",
      [pago, id],
    );
    if (!p) throw new Aviso("Ese pago ya no está.", 404);
    await exigirAbierto(db, p.date);
    await db.run("DELETE FROM acc_payments WHERE id = ?", [pago]);
    // Lo que vino del extracto sí pasó por el banco: se suelta y queda sin factura.
    await db.run("UPDATE acc_transactions SET reference_type = NULL, reference_id = NULL WHERE reference_type = ? AND reference_id = ? AND huella IS NOT NULL", [DE_UN_PAGO, pago]);
    await db.run("UPDATE acc_transactions SET status = 'Anulado' WHERE reference_type = ? AND reference_id = ?", [DE_UN_PAGO, pago]);
    return { que: `${dinero(p.valor, p.currency)} de la factura ${p.number}`, ...(await cuadrarFactura(db, id)) };
  });
  await anotar("pago_quitado", que);
  return estado;
});
