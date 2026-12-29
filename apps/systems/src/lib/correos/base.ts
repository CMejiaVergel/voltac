import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes } from "node:crypto";
import { safeEqual } from "@voltac/core/auth";
import { getDB } from "@/lib/db";
import { CONTACT } from "@/content/services";
import { PLANTILLAS_INICIALES } from "./iniciales";
import type { Correo } from "./tipos";

/**
 * Dónde viven los correos: contactos, plantillas, campañas y cada envío.
 *
 * Van en la base de la marca, junto a los leads. Las fechas se guardan en hora universal, como
 * las pone SQLite; la pantalla las muestra en hora de Colombia.
 */
let lista: Promise<void> | null = null;

export async function baseCorreos() {
  const db = await getDB();
  lista ??= (async () => {
    await db.exec(`
      CREATE TABLE IF NOT EXISTS correo_contactos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT NOT NULL COLLATE NOCASE UNIQUE,
        nombre TEXT NOT NULL DEFAULT '',
        empresa TEXT NOT NULL DEFAULT '',
        origen TEXT NOT NULL DEFAULT '',
        etiquetas TEXT NOT NULL DEFAULT '[]',
        estado TEXT NOT NULL DEFAULT 'activo',
        permiso_texto TEXT NOT NULL,
        permiso_en TEXT NOT NULL DEFAULT (datetime('now')),
        creado_en TEXT NOT NULL DEFAULT (datetime('now')),
        baja_en TEXT
      );
      CREATE TABLE IF NOT EXISTS correo_plantillas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL,
        recurso TEXT UNIQUE,
        correo TEXT NOT NULL,
        actualizado_en TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE TABLE IF NOT EXISTS correo_campanas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL,
        correo TEXT NOT NULL,
        etiquetas TEXT NOT NULL DEFAULT '[]',
        estado TEXT NOT NULL DEFAULT 'borrador',
        sale_en TEXT,
        terminada_en TEXT,
        creado_por TEXT NOT NULL DEFAULT '',
        actualizado_en TEXT NOT NULL DEFAULT (datetime('now'))
      );
      /* Un renglón por persona y por correo. El UNIQUE es lo que impide que a alguien le llegue dos veces la misma campaña. */
      CREATE TABLE IF NOT EXISTS correo_envios (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        contacto_id INTEGER NOT NULL,
        campana_id INTEGER,
        recurso TEXT,
        estado TEXT NOT NULL DEFAULT 'pendiente',
        intentos INTEGER NOT NULL DEFAULT 0,
        proximo_en TEXT NOT NULL DEFAULT (datetime('now')),
        error TEXT,
        creado_en TEXT NOT NULL DEFAULT (datetime('now')),
        enviado_en TEXT,
        clic_en TEXT,
        UNIQUE (campana_id, contacto_id)
      );
      CREATE INDEX IF NOT EXISTS idx_correo_envios_cola ON correo_envios(estado, proximo_en);
      CREATE INDEX IF NOT EXISTS idx_correo_envios_contacto ON correo_envios(contacto_id, creado_en);
      CREATE INDEX IF NOT EXISTS idx_correo_envios_enviado ON correo_envios(enviado_en);
      CREATE TABLE IF NOT EXISTS correo_ajustes (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        remitente TEXT NOT NULL DEFAULT 'Voltac',
        correo TEXT NOT NULL DEFAULT '',
        responder TEXT NOT NULL DEFAULT '',
        servidor TEXT NOT NULL DEFAULT 'smtp.resend.com',
        puerto INTEGER NOT NULL DEFAULT 465,
        clave TEXT NOT NULL DEFAULT '',
        avisos TEXT NOT NULL DEFAULT '',
        por_dia INTEGER NOT NULL DEFAULT 95,
        conectado INTEGER NOT NULL DEFAULT 0,
        problema TEXT NOT NULL DEFAULT '',
        espera_hasta TEXT
      );
      INSERT OR IGNORE INTO correo_ajustes (id) VALUES (1);
    `);
    if (!(await db.get("SELECT 1 FROM correo_plantillas LIMIT 1"))) {
      for (const p of PLANTILLAS_INICIALES) {
        await db.run("INSERT OR IGNORE INTO correo_plantillas (nombre, recurso, correo) VALUES (?, ?, ?)", [p.nombre, p.recurso, JSON.stringify(p.correo)]);
      }
    }
  })().catch((e) => {
    lista = null;
    throw e;
  });
  await lista;
  return db;
}

export interface FilaAjustes {
  remitente: string;
  correo: string;
  responder: string;
  servidor: string;
  puerto: number;
  clave: string;
  avisos: string;
  por_dia: number;
  conectado: number;
  problema: string;
  espera_hasta: string | null;
}
export const ajustes = async () => (await (await baseCorreos()).get<FilaAjustes>("SELECT * FROM correo_ajustes WHERE id = 1"))!;

export function leerJson<T>(texto: string | null | undefined, siNo: T): T {
  try {
    return (JSON.parse(texto || "null") as T) ?? siNo;
  } catch {
    return siNo;
  }
}
export const correoDe = (texto: string): Correo => ({ asunto: "", previo: "", titular: "", tono: "sol", bloques: [], ...leerJson<Partial<Correo>>(texto, {}) });

/** «2026-12-30T09:00», como lo escribe el calendario del panel en hora de Colombia, a hora universal. */
export function aUniversal(local: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(local)) return null;
  const d = new Date(`${local.slice(0, 16)}:00-05:00`);
  return Number.isNaN(+d) ? null : enSqlite(d);
}
export const enSqlite = (d: Date) => d.toISOString().slice(0, 19).replace("T", " ");

/* ── Secretos ─────────────────────────────────────────────────────────
   La contraseña del buzón se guarda cifrada con el secreto del servidor, que no está en la base:
   quien se lleve una copia de los datos no se lleva el correo. */

function llave(para: string): Buffer {
  const secreto = process.env.ADMIN_SESSION_SECRET;
  if (!secreto) throw new Error("Falta ADMIN_SESSION_SECRET en el servidor.");
  return Buffer.from(hkdfSync("sha256", secreto, "voltac-correos", para, 32));
}

export function cifrar(texto: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", llave("clave-buzon"), iv);
  const dentro = Buffer.concat([c.update(texto, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), dentro].map((b) => b.toString("base64url")).join(".");
}

export function descifrar(guardado: string): string | null {
  try {
    const [iv, sello, dentro] = guardado.split(".").map((p) => Buffer.from(p, "base64url"));
    const d = createDecipheriv("aes-256-gcm", llave("clave-buzon"), iv);
    d.setAuthTag(sello);
    return Buffer.concat([d.update(dentro), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}

/** Lo que va en los enlaces de un correo para que nadie pueda armar el de otra persona. */
export const firmar = (para: "baja" | "documento" | "clic", id: number | string) => createHmac("sha256", llave("enlaces")).update(`${para}:${id}`).digest("base64url").slice(0, 27);
export const firmaValida = (para: Parameters<typeof firmar>[0], id: number | string, firma: unknown) => typeof firma === "string" && safeEqual(firmar(para, id), firma);

export const enlaceBaja = (contacto: number) => `${CONTACT.site}/correo/baja?c=${contacto}&f=${firmar("baja", contacto)}`;
export const enlaceDocumento = (envio: number) => `/api/correos/documento?e=${envio}&f=${firmar("documento", envio)}`;
export const enlaceClic = (envio: number, n: number) => `${CONTACT.site}/api/correos/ir?e=${envio}&n=${n}&f=${firmar("clic", envio)}`;

/** Quien llama, sin guardar su dirección: solo sirve para contar cuántas veces pide. */
export const quienPide = (h: Headers) => h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",").pop()?.trim() ?? "desconocida";
