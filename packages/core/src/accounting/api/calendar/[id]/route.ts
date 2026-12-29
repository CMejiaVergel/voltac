import { leerEvento } from "../../../eventos";
import { Aviso, cuerpo, enTransaccion, responder, type Contexto } from "../../../servidor";

const NO_EXISTE = "Ese evento ya no existe.";

export const PUT = responder("No se pudo guardar el evento.", async (req, { params }: Contexto) => {
  const { id } = await params;
  const e = leerEvento(await cuerpo(req));
  const { changes } = await enTransaccion((db) =>
    db.run("UPDATE acc_calendar_events SET title=?, type=?, date=?, time=?, description=?, priority=?, recurrence=? WHERE id=?", [
      e.title, e.type, e.date, e.time, e.description, e.priority, e.recurrence, id,
    ]),
  );
  if (!changes) throw new Aviso(NO_EXISTE, 404);
});

export const DELETE = responder("No se pudo borrar el evento.", async (_req, { params }: Contexto) => {
  const { id } = await params;
  const { changes } = await enTransaccion((db) => db.run("DELETE FROM acc_calendar_events WHERE id = ?", [id]));
  if (!changes) throw new Aviso(NO_EXISTE, 404);
});
