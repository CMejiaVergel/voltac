import { getDB } from "../../../../../db";
import { esDia } from "../../../../../fechas";
import { DE_UN_PAGO, REDONDEO, dinero } from "../../../../comun";
import { cuadrarFactura, pagadoDe } from "../../../../ciclo";
import { Aviso, anotar, cuerpo, enTransaccion, quien, responder, type Contexto } from "../../../../servidor";

export const GET = responder("No se pudieron cargar los pagos.", async (_req, { params }: Contexto) => {
  const { id } = await params;
  const db = await getDB();
  return db.all("SELECT * FROM acc_payments WHERE invoice_id = ? ORDER BY date DESC, id DESC", [id]);
});

/**
 * Registra un pago. Lo que entró al banco queda además en ingresos o egresos; lo que el
 * cliente retuvo cubre la factura, pero no es plata que haya llegado.
 */
export const POST = responder("No se pudo registrar el pago.", async (req, { params }: Contexto) => {
  const { id } = await params;
  const d = await cuerpo(req);
  const monto = Number(d.amount) || 0;
  const retenido = Number(d.withheld) || 0;
  if (monto < 0 || retenido < 0 || !(monto + retenido > 0)) throw new Aviso("Escribe cuánto se pagó.");
  if (!esDia(d.date)) throw new Aviso("Falta la fecha del pago.");
  const medio = String(d.method || "Transferencia");
  const autor = await quien();

  const { factura, ...estado } = await enTransaccion(async (db) => {
    const f = await db.get(
      `SELECT i.*, CASE WHEN i.type = 'emitted' THEN c.name ELSE s.name END AS tercero
       FROM acc_invoices i
       LEFT JOIN acc_clients c ON i.type = 'emitted' AND i.third_party_id = c.id
       LEFT JOIN acc_suppliers s ON i.type = 'received' AND i.third_party_id = s.id
       WHERE i.id = ?`,
      [id],
    );
    if (!f) throw new Aviso("Esa factura ya no existe.", 404);
    const emitida = f.type === "emitted";
    if (f.status === "Anulada") throw new Aviso("La factura está anulada.", 409);
    if (f.status === "Borrador") {
      throw new Aviso(emitida ? "Todavía es un borrador. Márcala como enviada antes de registrar el pago." : "Todavía es un borrador. Déjala por pagar antes de registrar el pago.", 409);
    }

    const saldo = f.status === "Pagada" ? 0 : f.total - (await pagadoDe(db, id));
    if (saldo < REDONDEO) throw new Aviso("Esta factura ya está pagada.");
    if (monto + retenido > saldo + REDONDEO) throw new Aviso(`El saldo es ${dinero(saldo, f.currency)}. El pago no puede ser mayor.`);

    const { lastID } = await db.run(
      "INSERT INTO acc_payments (invoice_id, date, amount, withheld, method, reference, notes) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [id, d.date, monto, retenido, medio, d.reference || "", d.notes || ""],
    );

    if (d.movimiento !== false && monto > 0) {
      const cuenta = f.account_id ?? (await db.get("SELECT id FROM acc_accounts WHERE code = ?", [emitida ? "41" : "51"]))?.id ?? null;
      await db.run(
        `INSERT INTO acc_transactions (type, date, amount, currency, account_id, description, payment_method, status, reference_id, reference_type, notes, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'Completado', ?, ?, ?, ?)`,
        [
          emitida ? "Ingreso" : "Egreso", d.date, monto, f.currency || "COP", cuenta,
          `Pago de la factura ${f.number}${f.tercero ? ` · ${f.tercero}` : ""}`, medio, String(lastID), DE_UN_PAGO, d.reference || "", autor,
        ],
      );
    }
    return { factura: f, ...(await cuadrarFactura(db, id)) };
  });
  await anotar("pago_registrado", `${dinero(monto + retenido, factura.currency)} en la factura ${factura.number}`);
  return estado;
});

/** Quita un pago mal anotado y, si había dejado su ingreso o egreso, también lo anula. */
export const DELETE = responder("No se pudo quitar el pago.", async (req, { params }: Contexto) => {
  const { id } = await params;
  const pago = new URL(req.url).searchParams.get("pago");
  const { que, ...estado } = await enTransaccion(async (db) => {
    const p = await db.get(
      "SELECT p.amount + COALESCE(p.withheld, 0) AS valor, i.number, i.currency FROM acc_payments p JOIN acc_invoices i ON i.id = p.invoice_id WHERE p.id = ? AND i.id = ?",
      [pago, id],
    );
    if (!p) throw new Aviso("Ese pago ya no está.", 404);
    await db.run("DELETE FROM acc_payments WHERE id = ?", [pago]);
    await db.run("UPDATE acc_transactions SET status = 'Anulado' WHERE reference_type = ? AND reference_id = ?", [DE_UN_PAGO, pago]);
    return { que: `${dinero(p.valor, p.currency)} de la factura ${p.number}`, ...(await cuadrarFactura(db, id)) };
  });
  await anotar("pago_quitado", que);
  return estado;
});
