import { getDB } from "../../../db";
import { esInforme } from "../../catalogo";
import { Aviso, cuerpo, enTransaccion, responder } from "../../servidor";

export const GET = responder("No se pudieron cargar tus informes.", async () =>
  (await (await getDB()).all("SELECT * FROM acc_vistas ORDER BY nombre COLLATE NOCASE")).map((v) => ({ ...v, ajustes: JSON.parse(v.ajustes) })),
);

/** Guarda cómo quedó un informe. Con el mismo nombre, lo reemplaza. */
export const POST = responder("No se pudo guardar el informe.", async (req) => {
  const d = await cuerpo(req);
  const nombre = String(d.nombre ?? "").trim().slice(0, 80);
  if (!nombre) throw new Aviso("Ponle un nombre.");
  if (!esInforme(d.informe)) throw new Aviso("Ese informe no existe.");
  return enTransaccion(async (db) => {
    await db.run("DELETE FROM acc_vistas WHERE nombre = ? COLLATE NOCASE", [nombre]);
    const { lastID } = await db.run("INSERT INTO acc_vistas (nombre, informe, ajustes) VALUES (?, ?, ?)", [nombre, d.informe, JSON.stringify(d.ajustes ?? {})]);
    return { id: lastID };
  });
});

export const DELETE = responder("No se pudo quitar el informe.", async (req) => {
  await enTransaccion((db) => db.run("DELETE FROM acc_vistas WHERE id = ?", [new URL(req.url).searchParams.get("id")]));
});
