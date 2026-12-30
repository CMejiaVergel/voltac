import { createHash, randomBytes } from "node:crypto";
import { dirname, join } from "node:path";
import { operationalPath } from "@voltac/core/paths";
import { currentVertical } from "@voltac/core/vertical";
import { baseBandeja, leerJson } from "@/lib/bandeja/base";
import { MODELOS, type Charla, type EstadoAsistente, type Modelo, type Propuesta, type Turno } from "./comun";

/**
 * Las conversaciones con el asistente.
 *
 * Claude no guarda nada: cada pregunta es un proceso que nace y muere. La memoria es esta base, y de
 * aquí sale lo justo para que entienda de qué se venía hablando.
 */
let lista: Promise<void> | null = null;

export async function baseAsistente() {
  const db = await baseBandeja();
  lista ??= (async () => {
    const archivo = join(dirname(operationalPath(currentVertical())), "asistente.db");
    if (!(await db.all("PRAGMA database_list")).some((d) => d.name === "asi")) await db.exec(`ATTACH DATABASE '${archivo.replace(/'/g, "''")}' AS asi`);
    await db.exec(`
      PRAGMA asi.journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS asi.asi_charlas (id INTEGER PRIMARY KEY AUTOINCREMENT, titulo TEXT NOT NULL, creada_en TEXT NOT NULL DEFAULT (datetime('now')), tocada_en TEXT NOT NULL DEFAULT (datetime('now')));
      CREATE TABLE IF NOT EXISTS asi.asi_turnos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        charla_id INTEGER NOT NULL REFERENCES asi_charlas(id) ON DELETE CASCADE,
        pregunta TEXT NOT NULL,
        respuesta TEXT NOT NULL DEFAULT '',
        estado TEXT NOT NULL DEFAULT 'cola',
        pasos TEXT NOT NULL DEFAULT '[]',
        error TEXT NOT NULL DEFAULT '',
        modelo TEXT NOT NULL DEFAULT 'sonnet',
        entrada INTEGER NOT NULL DEFAULT 0,
        salida INTEGER NOT NULL DEFAULT 0,
        llave TEXT,
        visto_en TEXT,
        creado_en TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX IF NOT EXISTS asi.idx_asi_turnos ON asi_turnos(charla_id, id);
      CREATE TABLE IF NOT EXISTS asi.asi_propuestas (id INTEGER PRIMARY KEY AUTOINCREMENT, turno_id INTEGER NOT NULL REFERENCES asi_turnos(id) ON DELETE CASCADE, clase TEXT NOT NULL, datos TEXT NOT NULL, estado TEXT NOT NULL DEFAULT 'pendiente', dicho TEXT NOT NULL DEFAULT '');
      CREATE TABLE IF NOT EXISTS asi.asi_adjuntos (id INTEGER PRIMARY KEY AUTOINCREMENT, charla_id INTEGER REFERENCES asi_charlas(id) ON DELETE CASCADE, nombre TEXT NOT NULL, clase TEXT NOT NULL, texto TEXT NOT NULL, creado_en TEXT NOT NULL DEFAULT (datetime('now')));
      CREATE TABLE IF NOT EXISTS asi.asi_servicio (id INTEGER PRIMARY KEY CHECK (id = 1), visto_en TEXT);
      INSERT OR IGNORE INTO asi.asi_servicio (id) VALUES (1);
    `);
  })().catch((e) => {
    lista = null;
    throw e;
  });
  await lista;
  return db;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
const aPropuesta = (p: any): Propuesta => ({ ...p, datos: leerJson(p.datos, {}) });
const COLUMNAS = "id, charla_id, pregunta, respuesta, estado, pasos, error, modelo, entrada, salida, creado_en";

export async function charlas(): Promise<Charla[]> {
  return (await baseAsistente()).all("SELECT id, titulo, tocada_en FROM asi_charlas ORDER BY tocada_en DESC, id DESC LIMIT 60");
}
export async function leerCharla(id: number): Promise<Turno[]> {
  const db = await baseAsistente();
  // Si el servicio se cayó a mitad de una respuesta, no se queda pensando para siempre.
  await db.run("UPDATE asi_turnos SET estado = 'error', llave = NULL, error = 'Se cortó a mitad de la respuesta. Vuelve a preguntar.' WHERE charla_id = ? AND estado = 'corriendo' AND visto_en < datetime('now', '-90 seconds')", [id]);
  const [turnos, propuestas] = await Promise.all([
    db.all(`SELECT ${COLUMNAS} FROM (SELECT * FROM asi_turnos WHERE charla_id = ? ORDER BY id DESC LIMIT 60) ORDER BY id`, [id]),
    db.all("SELECT p.* FROM asi_propuestas p JOIN asi_turnos t ON t.id = p.turno_id WHERE t.charla_id = ? ORDER BY p.id", [id]),
  ]);
  return turnos.map((t) => ({ ...t, pasos: leerJson(t.pasos, []), propuestas: propuestas.filter((p) => p.turno_id === t.id).map(aPropuesta) })) as Turno[];
}

export async function guardarAdjunto(nombre: string, clase: "rut" | "texto", texto: string): Promise<number> {
  const db = await baseAsistente();
  // Lo que se adjuntó y nunca se mandó no se queda guardado.
  await db.run("DELETE FROM asi_adjuntos WHERE charla_id IS NULL AND creado_en < datetime('now', '-1 day')");
  return (await db.run("INSERT INTO asi_adjuntos (nombre, clase, texto) VALUES (?, ?, ?)", [nombre, clase, texto])).lastID!;
}

export async function preguntar(charla: number | null, pregunta: string, modelo: string, adjunto: number | null = null): Promise<{ error?: string; charla?: number }> {
  const db = await baseAsistente();
  const archivo = adjunto ? await db.get("SELECT id, nombre, clase FROM asi_adjuntos WHERE id = ? AND charla_id IS NULL", [adjunto]) : null;
  if (adjunto && !archivo) return { error: "El archivo ya no está. Adjúntalo otra vez." };
  const escrito = pregunta.trim().slice(0, 8000) || (archivo ? (archivo.clase === "rut" ? "Crea el cliente con este RUT." : "Mira este archivo y dime qué hago con él.") : "");
  if (!escrito) return { error: "Escribe la pregunta." };
  const texto = archivo ? `${escrito}\n\n[Adjunto ${archivo.id}: ${archivo.nombre}]` : escrito;
  if (await db.get("SELECT 1 FROM asi_turnos WHERE estado IN ('cola', 'corriendo') AND (visto_en IS NULL OR visto_en > datetime('now', '-90 seconds')) AND creado_en > datetime('now', '-10 minutes')")) return { error: "Todavía está respondiendo la anterior." };
  if (charla && !(await db.get("SELECT 1 FROM asi_charlas WHERE id = ?", [charla]))) charla = null;
  charla ??= (await db.run("INSERT INTO asi_charlas (titulo) VALUES (?)", [texto.replace(/\s+/g, " ").slice(0, 70)])).lastID!;
  if (archivo) await db.run("UPDATE asi_adjuntos SET charla_id = ? WHERE id = ?", [charla, archivo.id]);
  await db.run("INSERT INTO asi_turnos (charla_id, pregunta, modelo) VALUES (?, ?, ?)", [charla, texto, modelo in MODELOS ? modelo : "sonnet"]);
  await db.run("UPDATE asi_charlas SET tocada_en = datetime('now') WHERE id = ?", [charla]);
  return { charla };
}

export async function estadoAsistente(): Promise<EstadoAsistente> {
  const db = await baseAsistente();
  const [s, cuota, mes] = await Promise.all([
    db.get("SELECT visto_en > datetime('now', '-60 seconds') vivo FROM asi_servicio WHERE id = 1"),
    db.get("SELECT sesion, sesion_reinicia, semana, semana_reinicia, leida_en FROM reu.cuota ORDER BY id DESC LIMIT 1"),
    db.get("SELECT COUNT(*) preguntas, COALESCE(SUM(entrada), 0) entrada, COALESCE(SUM(salida), 0) salida FROM asi_turnos WHERE creado_en > datetime('now', '-30 days')"),
  ]);
  return { conectado: !!s?.vivo, cuota: (cuota as EstadoAsistente["cuota"]) ?? null, mes: mes as EstadoAsistente["mes"] };
}

/* ── Lo que pide el servicio ──────────────────────────────────────────── */

const huella = (t: string) => createHash("sha256").update(t).digest("hex");
const RECIENTES = 6;

/** Lo que se le recuerda: las últimas vueltas enteras y, de las de antes, solo de qué se habló. */
async function contexto(charla: number, turno: number): Promise<string> {
  const db = await baseAsistente();
  const filas = await db.all("SELECT id, pregunta, respuesta FROM asi_turnos WHERE charla_id = ? AND id < ? AND estado IN ('listo', 'detenido') ORDER BY id DESC LIMIT 30", [charla, turno]);
  if (!filas.length) return "";
  const hechas = await db.all("SELECT p.turno_id, p.clase, p.estado FROM asi_propuestas p JOIN asi_turnos t ON t.id = p.turno_id WHERE t.charla_id = ?", [charla]);
  const enteras = filas.slice(0, RECIENTES).reverse();
  const viejas = filas.slice(RECIENTES).reverse();
  return [
    viejas.length ? `Antes se habló de: ${viejas.map((v) => v.pregunta.replace(/\s+/g, " ").slice(0, 90)).join(" · ")}` : "",
    ...enteras.map((t) => {
      const suyas = hechas.filter((h) => h.turno_id === t.id).map((h) => `${h.clase}: ${h.estado}`).join(", ");
      return `Pregunta: ${t.pregunta.slice(0, 1500)}\nRespuesta: ${t.respuesta.slice(0, 1800)}${suyas ? `\n(Propuestas: ${suyas})` : ""}`;
    }),
  ].filter(Boolean).join("\n\n");
}

/** Entrega la siguiente pregunta con una llave que solo sirve mientras se responde. */
export async function tomar() {
  const db = await baseAsistente();
  await db.run("UPDATE asi_servicio SET visto_en = datetime('now') WHERE id = 1");
  const t = await db.get("SELECT * FROM asi_turnos WHERE estado = 'cola' ORDER BY id LIMIT 1");
  if (!t) return null;
  const llave = `voltac_asi_${randomBytes(32).toString("hex")}`;
  const r = await db.run("UPDATE asi_turnos SET estado = 'corriendo', llave = ?, visto_en = datetime('now') WHERE id = ? AND estado = 'cola'", [huella(llave), t.id]);
  return r.changes ? { id: t.id as number, llave, pregunta: t.pregunta as string, modelo: t.modelo as Modelo, contexto: await contexto(t.charla_id, t.id) } : null;
}
export async function turnoDeLlave(cabecera: string | null): Promise<number | null> {
  if (!cabecera?.startsWith("Bearer voltac_asi_")) return null;
  const t = await (await baseAsistente()).get("SELECT id FROM asi_turnos WHERE llave = ? AND estado = 'corriendo'", [huella(cabecera.slice(7))]);
  return t?.id ?? null;
}
/** Lo que va escribiendo. Devuelve si debe seguir: la persona pudo detenerlo. */
export async function avanzar(id: number, d: { respuesta?: string; pasos?: string[] }): Promise<boolean> {
  const r = await (await baseAsistente()).run("UPDATE asi_turnos SET respuesta = COALESCE(?, respuesta), pasos = COALESCE(?, pasos), visto_en = datetime('now') WHERE id = ? AND estado = 'corriendo'", [d.respuesta?.slice(0, 60_000) ?? null, d.pasos ? JSON.stringify(d.pasos.slice(-30)) : null, id]);
  return !!r.changes;
}
export async function terminar(id: number, d: { respuesta?: string; error?: string; entrada?: number; salida?: number }) {
  await (await baseAsistente()).run("UPDATE asi_turnos SET respuesta = CASE WHEN ? != '' THEN ? ELSE respuesta END, estado = CASE WHEN estado = 'detenido' THEN estado ELSE ? END, error = ?, entrada = ?, salida = ?, llave = NULL WHERE id = ?", [d.respuesta ?? "", (d.respuesta ?? "").slice(0, 60_000), d.error ? "error" : "listo", (d.error ?? "").slice(0, 400), Number(d.entrada) || 0, Number(d.salida) || 0, id]);
}
export async function proponer(turno: number, clase: string, datos: object): Promise<number> {
  return (await (await baseAsistente()).run("INSERT INTO asi_propuestas (turno_id, clase, datos) VALUES (?, ?, ?)", [turno, clase, JSON.stringify(datos)])).lastID!;
}
