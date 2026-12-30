import { getDB } from "../../../db";
import { crearMovimiento } from "../../documentos";
import { MOVIMIENTOS } from "../../movimientos";
import { cuerpo, responder } from "../../servidor";

/** Los movimientos, con su categoría y, si nacieron de un pago, la factura de la que vienen. */
export const GET = responder("No se pudieron cargar los movimientos.", async (req) => {
  const busca = new URL(req.url).searchParams;
  const filtros: string[] = [];
  const valores: string[] = [];
  for (const [parametro, condicion] of [
    ["type", "t.type = ?"],
    ["status", "t.status = ?"],
    ["category", "t.account_id = ?"],
    ["banco", "COALESCE(t.banco_id, 0) = CAST(? AS INTEGER)"],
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

export const POST = responder("No se pudo guardar el movimiento.", async (req) => crearMovimiento(await cuerpo(req)));
