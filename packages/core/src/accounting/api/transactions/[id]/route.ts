import type { Database } from "sqlite";
import { getDB } from "../../../../db";
import { dinero } from "../../../comun";
import { MOVIMIENTOS, exigirSuelto, leerMovimiento } from "../../../movimientos";
import { Aviso, anotar, cuerpo, enTransaccion, exigirAbierto, responder, type Contexto } from "../../../servidor";

async function buscar(db: Database, id: string) {
  const m = await db.get(`${MOVIMIENTOS} WHERE t.id = ?`, [id]);
  if (!m) throw new Aviso("Ese movimiento ya no existe.", 404);
  return m;
}

export const GET = responder("No se pudo abrir el movimiento.", async (_req, { params }: Contexto) => buscar(await getDB(), (await params).id));

/** Cambia solo lo que llega: marcar un pendiente como hecho manda nada más el estado. */
export const PUT = responder("No se pudo guardar el movimiento.", async (req, { params }: Contexto) => {
  const { id } = await params;
  const d = await cuerpo(req);
  const m = await enTransaccion(async (db) => {
    const actual = await buscar(db, id);
    exigirSuelto(actual);
    const m = leerMovimiento(d, actual);
    await exigirAbierto(db, actual.date, m.date);
    await db.run(
      "UPDATE acc_transactions SET type=?, date=?, amount=?, currency=?, account_id=?, description=?, payment_method=?, status=?, notes=?, banco_id=?, banco_destino=?, trm=?, tercero_ref=? WHERE id=?",
      [m.type, m.date, m.amount, m.currency, m.account_id, m.description, m.payment_method, m.status, m.notes, m.banco_id, m.banco_destino, m.trm, m.tercero_ref, id],
    );
    return m;
  });
  await anotar("movimiento_cambiado", `${m.type} de ${dinero(m.amount, m.currency)}: ${m.description}`);
});

/** Se anula, no se borra: así queda dicho que existió. */
export const DELETE = responder("No se pudo anular el movimiento.", async (_req, { params }: Contexto) => {
  const { id } = await params;
  const m = await enTransaccion(async (db) => {
    const m = await buscar(db, id);
    exigirSuelto(m);
    await exigirAbierto(db, m.date);
    await db.run("UPDATE acc_transactions SET status = 'Anulado' WHERE id = ?", [id]);
    return m;
  });
  await anotar("movimiento_anulado", `${m.type} de ${dinero(m.amount, m.currency)}: ${m.description}`);
});
