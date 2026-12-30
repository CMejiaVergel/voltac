import { getDB } from "../../../db";
import { hoy } from "../../../fechas";
import { CUENTA_BANCO, cuentaDeBanco, leerLibro, saldos } from "../../libro";
import { Aviso, cuerpo, enTransaccion, responder } from "../../servidor";

/** Las cuentas de la empresa con su saldo de hoy, sacado del libro. */
export const GET = responder("No se pudieron cargar las cuentas.", async () => {
  const db = await getDB();
  const [bancos, libro] = [await db.all("SELECT * FROM acc_bancos ORDER BY activa DESC, id"), await leerLibro(db)];
  const s = saldos(libro, hoy());
  return bancos.map((b) => ({ ...b, saldo: s.get(cuentaDeBanco(b)) ?? 0 }));
});

const revisar = (d: Record<string, unknown>) => {
  const nombre = String(d.nombre ?? "").trim().slice(0, 60);
  if (nombre.length < 2) throw new Aviso("Ponle un nombre a la cuenta.");
  if (!(String(d.clase) in CUENTA_BANCO)) throw new Aviso("Elige qué clase de cuenta es.");
  return [nombre, String(d.clase), String(d.numero ?? "").trim().slice(0, 40)];
};

export const POST = responder("No se pudo crear la cuenta.", async (req) => {
  const datos = revisar(await cuerpo(req));
  const { lastID } = await enTransaccion((db) => db.run("INSERT INTO acc_bancos (nombre, clase, numero) VALUES (?, ?, ?)", datos));
  return { id: lastID };
});

export const PUT = responder("No se pudo guardar la cuenta.", async (req) => {
  const d = await cuerpo(req);
  const datos = revisar(d);
  await enTransaccion((db) => db.run("UPDATE acc_bancos SET nombre = ?, clase = ?, numero = ?, activa = ? WHERE id = ?", [...datos, d.activa === 0 || d.activa === false ? 0 : 1, d.id]));
});
