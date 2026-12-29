import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { dataDir, operationalPath } from "@voltac/core/paths";
import type { Persona } from "@voltac/core/permiso";
import { currentVertical } from "@voltac/core/vertical";
import { baseGestion } from "@voltac/core/gestion/base";
import { AJUSTES, type Ajustes, type Buzon } from "./comun";

/**
 * El correo de los buzones de Voltac.
 *
 * Zoho recibe y envía; aquí queda una copia de lo que hay, para buscar rápido, unirlo con los
 * clientes y conservar lo que se saca de Zoho cuando se llena. Va en su propio archivo porque
 * es lo más privado y lo que más crece.
 */
let lista: Promise<void> | null = null;

export const carpetaCorreo = (...partes: string[]) => join(dataDir(), currentVertical(), "correo", ...partes);

export async function baseBandeja() {
  const db = await baseGestion();
  lista ??= (async () => {
    const archivo = join(dirname(operationalPath(currentVertical())), "correo.db");
    mkdirSync(carpetaCorreo(), { recursive: true });
    if (!(await db.all("PRAGMA database_list")).some((d) => d.name === "buz")) await db.exec(`ATTACH DATABASE '${archivo.replace(/'/g, "''")}' AS buz`);
    await db.exec(`
      PRAGMA buz.journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS buz.buzones (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        direccion TEXT NOT NULL COLLATE NOCASE UNIQUE,
        nombre TEXT NOT NULL DEFAULT '',
        cuenta TEXT NOT NULL,
        cliente TEXT NOT NULL,
        secreto TEXT NOT NULL,
        permiso TEXT NOT NULL,
        remitentes TEXT NOT NULL DEFAULT '[]',
        carpetas TEXT NOT NULL DEFAULT '{}',
        firma_id INTEGER,
        foto TEXT NOT NULL DEFAULT '',
        tono TEXT NOT NULL DEFAULT 'azul',
        ausente TEXT,
        usado REAL NOT NULL DEFAULT 0,
        cupo REAL NOT NULL DEFAULT 0,
        problema TEXT NOT NULL DEFAULT '',
        revisado_en TEXT,
        creado_en TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE TABLE IF NOT EXISTS buz.buzon_accesos (
        buzon_id INTEGER NOT NULL REFERENCES buzones(id) ON DELETE CASCADE,
        usuario TEXT NOT NULL COLLATE NOCASE,
        PRIMARY KEY (buzon_id, usuario)
      );
      /* Hasta dónde va la primera copia de cada carpeta de Zoho. */
      CREATE TABLE IF NOT EXISTS buz.recorridos (
        buzon_id INTEGER NOT NULL REFERENCES buzones(id) ON DELETE CASCADE,
        zcarpeta TEXT NOT NULL,
        sigue INTEGER NOT NULL DEFAULT 1,
        completa INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (buzon_id, zcarpeta)
      );
      CREATE TABLE IF NOT EXISTS buz.cartas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        buzon_id INTEGER NOT NULL REFERENCES buzones(id) ON DELETE CASCADE,
        zid TEXT NOT NULL,
        zcarpeta TEXT NOT NULL,
        carpeta TEXT NOT NULL,
        hilo TEXT NOT NULL,
        de_nombre TEXT NOT NULL DEFAULT '',
        de TEXT NOT NULL DEFAULT '',
        para TEXT NOT NULL DEFAULT '',
        cc TEXT NOT NULL DEFAULT '',
        otro TEXT NOT NULL DEFAULT '',
        dominio TEXT NOT NULL DEFAULT '',
        asunto TEXT NOT NULL DEFAULT '',
        resumen TEXT NOT NULL DEFAULT '',
        en TEXT NOT NULL,
        leido INTEGER NOT NULL DEFAULT 0,
        destacado INTEGER NOT NULL DEFAULT 0,
        adjuntos INTEGER NOT NULL DEFAULT 0,
        peso INTEGER NOT NULL DEFAULT 0,
        empresa_id INTEGER,
        carpeta_id INTEGER,
        cuerpo TEXT,
        reunion TEXT,
        nuevo INTEGER NOT NULL DEFAULT 0,
        tocado_en TEXT,
        guardado_en TEXT,
        original TEXT,
        huella TEXT,
        atascado TEXT,
        UNIQUE (buzon_id, zid)
      );
      CREATE INDEX IF NOT EXISTS buz.idx_mensajes_lista ON cartas(buzon_id, carpeta, en);
      CREATE INDEX IF NOT EXISTS buz.idx_mensajes_hilo ON cartas(buzon_id, hilo);
      CREATE INDEX IF NOT EXISTS buz.idx_mensajes_empresa ON cartas(empresa_id, en);
      CREATE TABLE IF NOT EXISTS buz.adjuntos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        mensaje_id INTEGER NOT NULL REFERENCES cartas(id) ON DELETE CASCADE,
        zid TEXT NOT NULL,
        nombre TEXT NOT NULL,
        peso INTEGER NOT NULL DEFAULT 0,
        cid TEXT NOT NULL DEFAULT '',
        dentro INTEGER NOT NULL DEFAULT 0,
        ruta TEXT,
        UNIQUE (mensaje_id, zid)
      );
      /* Borradores, lo que espera su hora y lo que ya salió: el mismo correo en distintos momentos. */
      CREATE TABLE IF NOT EXISTS buz.salidas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        buzon_id INTEGER NOT NULL REFERENCES buzones(id) ON DELETE CASCADE,
        de TEXT NOT NULL,
        para TEXT NOT NULL DEFAULT '',
        cc TEXT NOT NULL DEFAULT '',
        cco TEXT NOT NULL DEFAULT '',
        asunto TEXT NOT NULL DEFAULT '',
        cuerpo TEXT NOT NULL DEFAULT '',
        diseno TEXT NOT NULL DEFAULT 'sencillo',
        boton TEXT NOT NULL DEFAULT '',
        enlace TEXT NOT NULL DEFAULT '',
        firma_id INTEGER,
        adjuntos TEXT NOT NULL DEFAULT '[]',
        modo TEXT NOT NULL DEFAULT 'nuevo',
        mensaje_id INTEGER,
        recordar INTEGER NOT NULL DEFAULT 0,
        estado TEXT NOT NULL DEFAULT 'borrador',
        sale_en TEXT,
        enviado_en TEXT,
        error TEXT NOT NULL DEFAULT '',
        autor TEXT NOT NULL DEFAULT '',
        origen TEXT NOT NULL DEFAULT 'persona',
        actualizado_en TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX IF NOT EXISTS buz.idx_salidas_estado ON salidas(estado, sale_en);
      CREATE TABLE IF NOT EXISTS buz.seguimientos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        buzon_id INTEGER NOT NULL REFERENCES buzones(id) ON DELETE CASCADE,
        para TEXT NOT NULL,
        asunto TEXT NOT NULL,
        dia TEXT NOT NULL,
        desde TEXT NOT NULL DEFAULT (datetime('now')),
        cerrado_en TEXT
      );
      CREATE TABLE IF NOT EXISTS buz.firmas (id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT NOT NULL, datos TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS buz.respuestas (id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT NOT NULL, asunto TEXT NOT NULL DEFAULT '', cuerpo TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS buz.carpetas (id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT NOT NULL COLLATE NOCASE UNIQUE, tono TEXT NOT NULL DEFAULT 'azul');
      CREATE TABLE IF NOT EXISTS buz.reglas (id INTEGER PRIMARY KEY AUTOINCREMENT, campo TEXT NOT NULL, valor TEXT NOT NULL, hacer TEXT NOT NULL, activa INTEGER NOT NULL DEFAULT 1);
      CREATE TABLE IF NOT EXISTS buz.confiados (correo TEXT PRIMARY KEY COLLATE NOCASE);
      CREATE TABLE IF NOT EXISTS buz.ajustes (id INTEGER PRIMARY KEY CHECK (id = 1), datos TEXT NOT NULL DEFAULT '{}');
      INSERT OR IGNORE INTO buz.ajustes (id) VALUES (1);
    `);
    // Lo que se estaba enviando al apagarse el servidor pudo haber salido: no se repite solo.
    await db.run("UPDATE salidas SET estado = 'error', error = 'El servidor se reinició mientras salía. Mira en Enviados si llegó antes de repetirlo.' WHERE estado = 'enviando' AND actualizado_en < datetime('now', '-5 minutes')");
  })().catch((e) => {
    lista = null;
    throw e;
  });
  await lista;
  return db;
}

export function leerJson<T>(texto: string | null | undefined, siNo: T): T {
  try {
    return (JSON.parse(texto || "null") as T) ?? siNo;
  } catch {
    return siNo;
  }
}

export async function ajustesBandeja(): Promise<Ajustes> {
  const f = await (await baseBandeja()).get("SELECT datos FROM ajustes WHERE id = 1");
  return { ...AJUSTES, ...leerJson<Partial<Ajustes>>(f?.datos, {}) };
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export const aBuzon = (f: any): Buzon => ({ id: f.id, direccion: f.direccion, nombre: f.nombre, remitentes: leerJson(f.remitentes, []), firma_id: f.firma_id, foto: f.foto, tono: f.tono, ausente: leerJson(f.ausente, null), usado: f.usado, cupo: f.cupo, problema: f.problema, revisado_en: f.revisado_en });

/** Los buzones que esta persona puede abrir. El dueño, todos; los demás, los que él les dio. */
export async function misBuzones({ rol, usuario }: Pick<Persona, "rol" | "usuario">): Promise<Buzon[]> {
  const db = await baseBandeja();
  const filas = rol === "propietario" ? await db.all("SELECT * FROM buzones ORDER BY id") : await db.all("SELECT b.* FROM buzones b JOIN buzon_accesos a ON a.buzon_id = b.id WHERE a.usuario = ? ORDER BY b.id", [usuario]);
  return filas.map(aBuzon);
}
export const puedeBuzon = async (persona: Pick<Persona, "rol" | "usuario">, id: number) => (await misBuzones(persona)).some((b) => b.id === id);
