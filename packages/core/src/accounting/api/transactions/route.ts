import { getDB } from "../../../db";
import { dinero } from "../../comun";
import { MOVIMIENTOS, leerMovimiento } from "../../movimientos";
import { anotar, cuerpo, enTransaccion, quien, responder } from "../../servidor";

/** Los movimientos, con su categoría y, si nacieron de un pago, la factura de la que vienen. */
export const GET = responder("No se pudieron cargar los movimientos.", async (req) => {
  const busca = new URL(req.url).searchParams;
  const filtros: string[] = [];
  const valores: string[] = [];
  for (const [parametro, condicion] of [
    ["type", "t.type = ?"],
    ["status", "t.status = ?"],
    ["category", "t.account_id = ?"],
    ["desde", "substr(t.date, 1, 10) >= ?"],
    ["hasta", "substr(t.date, 1, 10) <= ?"],
  ]) {
    const valor = busca.get(parametro);
    if (!valor) continue;
    filtros.push(condicion);
    valores.push(valor);
  }
  const db = await getDB();
  return db.all(`${MOVIMIENTOS} ${filtros.length ? `WHERE ${filtros.join(" AND ")}` : ""} ORDER BY t.date DESC, t.id DESC`, valores);
});

export const POST = responder("No se pudo guardar el movimiento.", async (req) => {
  const m = leerMovimiento(await cuerpo(req));
  const autor = await quien();
  const { lastID } = await enTransaccion((db) =>
    db.run(
      `INSERT INTO acc_transactions (type, date, amount, currency, account_id, description, payment_method, status, notes, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [m.type, m.date, m.amount, m.currency, m.account_id, m.description, m.payment_method, m.status, m.notes, autor],
    ),
  );
  await anotar("movimiento_creado", `${m.type} de ${dinero(m.amount, m.currency)}: ${m.description}`);
  return { id: lastID };
});
