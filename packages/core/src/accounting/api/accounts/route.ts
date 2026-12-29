import { getDB } from "../../../db";
import { Aviso, cuerpo, enTransaccion, responder } from "../../servidor";

/** Las clases del plan de cuentas colombiano. */
const CLASES = ["Activo", "Pasivo", "Patrimonio", "Ingreso", "Egreso", "Costo"];

export const GET = responder("No se pudo cargar el plan de cuentas.", async (req) => {
  const todas = new URL(req.url).searchParams.has("todas");
  const db = await getDB();
  return db.all(`SELECT * FROM acc_accounts ${todas ? "" : "WHERE is_active = 1"} ORDER BY code ASC`);
});

export const POST = responder("No se pudo crear la cuenta.", async (req) => {
  const d = await cuerpo(req);
  const code = String(d.code ?? "").trim();
  const name = String(d.name ?? "").trim();
  if (!/^\d{1,10}$/.test(code)) throw new Aviso("El código lleva solo números, hasta diez.");
  if (!name) throw new Aviso("Escribe el nombre de la cuenta.");
  if (!CLASES.includes(d.type)) throw new Aviso("Elige la clase de la cuenta.");
  return enTransaccion(async (db) => {
    if (await db.get("SELECT 1 FROM acc_accounts WHERE code = ?", [code])) throw new Aviso(`Ya existe la cuenta ${code}.`, 409);
    const { lastID } = await db.run("INSERT INTO acc_accounts (code, name, type) VALUES (?, ?, ?)", [code, name, d.type]);
    return { id: lastID };
  });
});

/** Cambia el nombre o la apaga. El código no: hay movimientos que ya lo usan. */
export const PUT = responder("No se pudo guardar la cuenta.", async (req) => {
  const d = await cuerpo(req);
  await enTransaccion(async (db) => {
    const cuenta = await db.get("SELECT * FROM acc_accounts WHERE id = ?", [d.id]);
    if (!cuenta) throw new Aviso("Esa cuenta ya no existe.", 404);
    const name = d.name === undefined ? cuenta.name : String(d.name).trim();
    if (!name) throw new Aviso("Escribe el nombre de la cuenta.");
    const activa = d.is_active === undefined ? cuenta.is_active : d.is_active ? 1 : 0;
    await db.run("UPDATE acc_accounts SET name = ?, is_active = ? WHERE id = ?", [name, activa, d.id]);
  });
});
