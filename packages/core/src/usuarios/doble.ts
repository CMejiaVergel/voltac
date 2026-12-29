import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from "node:crypto";
import { adminConfig, safeEqual } from "../auth";
import { getDB } from "../db";

/**
 * Verificación en dos pasos: además de la contraseña, el código de una aplicación como Google
 * Authenticator (RFC 6238, seis dígitos cada treinta segundos).
 *
 * Cada quien la activa en su cuenta. Queda activa solo después de escribir un código bueno: si el
 * celular no leyó bien el dibujo, nadie se queda por fuera.
 */
const PASO = 30;
const LETRAS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function aBase32(b: Buffer): string {
  let bits = "";
  for (const x of b) bits += x.toString(2).padStart(8, "0");
  return (bits.match(/.{1,5}/g) ?? []).map((g) => LETRAS[parseInt(g.padEnd(5, "0"), 2)]).join("");
}
function deBase32(s: string): Buffer {
  const bits = [...s].map((c) => LETRAS.indexOf(c).toString(2).padStart(5, "0")).join("");
  return Buffer.from((bits.match(/.{8}/g) ?? []).map((g) => parseInt(g, 2)));
}
export function codigoDe(secreto: string, paso: number): string {
  const cuenta = Buffer.alloc(8);
  cuenta.writeBigUInt64BE(BigInt(paso));
  const h = createHmac("sha1", deBase32(secreto)).update(cuenta).digest();
  const i = h[19] & 15;
  return String((h.readUInt32BE(i) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}
/** El paso al que corresponde un código, con medio minuto de margen a cada lado, o `null`. */
export function pasoDe(secreto: string, codigo: string, ahora = Date.now()): number | null {
  const actual = Math.floor(ahora / 1000 / PASO);
  return [actual, actual - 1, actual + 1].find((p) => safeEqual(codigoDe(secreto, p), codigo)) ?? null;
}

const llave = () => createHash("sha256").update(`doble-paso:${adminConfig()!.secret}`).digest();
function cifrar(texto: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", llave(), iv);
  const dentro = Buffer.concat([c.update(texto, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), dentro].map((b) => b.toString("base64url")).join(".");
}
function descifrar(guardado: string): string | null {
  try {
    const [iv, sello, dentro] = guardado.split(".").map((p) => Buffer.from(p, "base64url"));
    const d = createDecipheriv("aes-256-gcm", llave(), iv);
    d.setAuthTag(sello);
    return Buffer.concat([d.update(dentro), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}
const huella = (c: string) => createHash("sha256").update(`doble:${c}`).digest("hex");
const limpio = (c: string) => c.replace(/[\s-]/g, "").toUpperCase();

export const nuevoSecreto = () => aBase32(randomBytes(20));

export async function tieneDoble(usuario: string): Promise<boolean> {
  return !!(await (await getDB()).get("SELECT 1 FROM sys.usuarios WHERE usuario = ? AND doble IS NOT NULL", [usuario]));
}

/** Los códigos de respaldo que se le muestran una sola vez, o `null` si el código no era. */
export async function activarDoble(usuario: string, secreto: string, codigo: string): Promise<string[] | null> {
  const paso = /^[A-Z2-7]{32}$/.test(secreto) ? pasoDe(secreto, limpio(codigo)) : null;
  if (paso === null) return null;
  const respaldo = Array.from({ length: 8 }, () => aBase32(randomBytes(5)));
  await (await getDB()).run("UPDATE sys.usuarios SET doble = ?, doble_paso = ?, doble_respaldo = ? WHERE usuario = ?", [cifrar(secreto), paso, JSON.stringify(respaldo.map(huella)), usuario]);
  return respaldo.map((c) => `${c.slice(0, 4)}-${c.slice(4)}`);
}
export async function quitarDoble(usuario: string): Promise<void> {
  await (await getDB()).run("UPDATE sys.usuarios SET doble = NULL, doble_paso = NULL, doble_respaldo = NULL WHERE usuario = ?", [usuario]);
}

/** Cada código sirve una vez, también los de la aplicación: quien lo vea en la pantalla llega tarde. */
export async function comprobarDoble(usuario: string, codigo: string): Promise<"bien" | "mal" | "ilegible"> {
  const db = await getDB();
  const f = await db.get<{ doble: string; doble_paso: number | null; doble_respaldo: string | null }>("SELECT doble, doble_paso, doble_respaldo FROM sys.usuarios WHERE usuario = ? AND doble IS NOT NULL", [usuario]);
  if (!f) return "mal";
  const c = limpio(codigo);
  if (/^\d{6}$/.test(c)) {
    const secreto = descifrar(f.doble);
    if (!secreto) return "ilegible";
    const paso = pasoDe(secreto, c);
    if (paso === null) return "mal";
    const r = await db.run("UPDATE sys.usuarios SET doble_paso = ? WHERE usuario = ? AND COALESCE(doble_paso, 0) < ?", [paso, usuario, paso]);
    return r.changes ? "bien" : "mal";
  }
  const quedan: string[] = JSON.parse(f.doble_respaldo ?? "[]");
  if (!quedan.includes(huella(c))) return "mal";
  const r = await db.run("UPDATE sys.usuarios SET doble_respaldo = ? WHERE usuario = ? AND doble_respaldo = ?", [JSON.stringify(quedan.filter((h) => h !== huella(c))), usuario, f.doble_respaldo]);
  return r.changes ? "bien" : "mal";
}
