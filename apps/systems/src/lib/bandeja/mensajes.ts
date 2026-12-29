import type { Persona } from "@voltac/core/permiso";
import { ajustesBandeja, baseBandeja, leerJson, misBuzones } from "./base";
import { type Abierto, type Adjunto, type CarpetaPropia, type EnLista, type Firma, type Regla, type Respuesta } from "./comun";
import { traerCuerpo } from "./copiar";
import { aSalida } from "./enviar";

/* eslint-disable @typescript-eslint/no-explicit-any */
const COLUMNAS = "m.id, m.buzon_id, m.carpeta, m.hilo, m.de_nombre, m.de, m.para, m.cc, m.otro, m.asunto, m.resumen, m.en, m.leido, m.destacado, m.adjuntos, m.empresa_id, m.carpeta_id, (m.guardado_en IS NOT NULL) guardado";
const POR_PAGINA = 50;
type Quien = Pick<Persona, "rol" | "usuario">;

export interface Busqueda {
  buzon?: number;
  /** entrada, enviados, archivo, spam, papelera, destacados, todo */
  ver?: string;
  empresa?: number;
  carpeta?: number;
  busca?: string;
  sinLeer?: boolean;
  salta?: number;
}

/** Una línea por conversación, con su último mensaje. */
export async function listar(quien: Quien, q: Busqueda): Promise<{ mensajes: EnLista[]; hay: boolean }> {
  const suyos = (await misBuzones(quien)).map((b) => b.id).filter((id) => !q.buzon || id === q.buzon);
  if (!suyos.length) return { mensajes: [], hay: false };
  const donde = [`m.buzon_id IN (${suyos.join(",")})`];
  const valores: unknown[] = [];
  const vista = q.ver ?? "entrada";
  if (q.empresa || q.carpeta || vista === "todo" || vista === "destacados") donde.push("m.carpeta IN ('entrada', 'enviados', 'archivo')");
  else {
    donde.push("m.carpeta = ?");
    valores.push(vista);
  }
  if (vista === "destacados") donde.push("m.destacado = 1");
  if (q.empresa) donde.push("m.empresa_id = ?"), valores.push(q.empresa);
  if (q.carpeta) donde.push("m.carpeta_id = ?"), valores.push(q.carpeta);
  if (q.sinLeer) donde.push("m.leido = 0");
  for (const palabra of (q.busca ?? "").trim().split(/\s+/).filter(Boolean).slice(0, 6)) {
    donde.push("(m.asunto LIKE ? ESCAPE '\\' OR m.de LIKE ? ESCAPE '\\' OR m.de_nombre LIKE ? ESCAPE '\\' OR m.para LIKE ? ESCAPE '\\' OR m.resumen LIKE ? ESCAPE '\\' OR m.cuerpo LIKE ? ESCAPE '\\')");
    valores.push(...Array(6).fill(`%${palabra.replace(/[\\%_]/g, "\\$&")}%`));
  }
  const db = await baseBandeja();
  const filas = await db.all(
    `SELECT ${COLUMNAS}, MAX(m.en) ultimo, COUNT(*) cuantos, SUM(m.leido = 0) sinLeer, SUM(m.destacado) > 0 destacado, SUM(m.adjuntos) > 0 adjuntos FROM cartas m WHERE ${donde.join(" AND ")} GROUP BY m.buzon_id, m.hilo ORDER BY ultimo DESC LIMIT ? OFFSET ?`,
    [...valores, POR_PAGINA + 1, Math.max(0, q.salta ?? 0)],
  );
  return { mensajes: filas.slice(0, POR_PAGINA).map(({ ultimo: _u, ...f }) => f as EnLista), hay: filas.length > POR_PAGINA };
}

export async function cuentas(quien: Quien) {
  const buzones = await misBuzones(quien);
  const db = await baseBandeja();
  const suyos = buzones.map((b) => b.id).join(",") || "0";
  const [sinLeer, empresas, propias, borradores, fila, fallos] = await Promise.all([
    db.all(`SELECT buzon_id, COUNT(DISTINCT hilo) n FROM cartas WHERE leido = 0 AND carpeta = 'entrada' AND buzon_id IN (${suyos}) GROUP BY buzon_id`),
    db.all(`SELECT e.id, e.nombre, e.tono, COUNT(m.id) n, SUM(m.leido = 0 AND m.carpeta = 'entrada') sinLeer FROM empresas e LEFT JOIN cartas m ON m.empresa_id = e.id AND m.carpeta IN ('entrada', 'enviados', 'archivo') AND m.buzon_id IN (${suyos}) WHERE e.archivada = 0 GROUP BY e.id HAVING n > 0 OR e.dominios != '[]' ORDER BY n = 0, MAX(m.en) DESC, e.nombre LIMIT 60`),
    db.all(`SELECT c.*, COUNT(m.id) n FROM carpetas c LEFT JOIN cartas m ON m.carpeta_id = c.id AND m.buzon_id IN (${suyos}) GROUP BY c.id ORDER BY c.nombre`),
    db.get(`SELECT COUNT(*) n FROM salidas WHERE estado = 'borrador' AND buzon_id IN (${suyos})`),
    db.get(`SELECT COUNT(*) n FROM salidas WHERE estado IN ('cola', 'enviando') AND buzon_id IN (${suyos})`),
    db.get(`SELECT COUNT(*) n FROM salidas WHERE estado = 'error' AND buzon_id IN (${suyos})`),
  ]);
  return {
    buzones,
    sinLeer: Object.fromEntries(sinLeer.map((s) => [s.buzon_id, s.n])) as Record<number, number>,
    empresas: empresas as { id: number; nombre: string; tono: string; n: number; sinLeer: number }[],
    carpetas: propias as (CarpetaPropia & { n: number })[],
    borradores: borradores!.n as number,
    fila: fila!.n as number,
    fallos: fallos!.n as number,
  };
}

/** La conversación completa de un mensaje, con el texto de cada uno. Lo que aún no se había traído, se trae. */
export async function abrir(quien: Quien, id: number): Promise<Abierto[] | null> {
  const db = await baseBandeja();
  const suyos = (await misBuzones(quien)).map((b) => b.id);
  const m = await db.get("SELECT buzon_id, hilo, carpeta FROM cartas WHERE id = ?", [id]);
  if (!m || !suyos.includes(m.buzon_id)) return null;
  const visibles = ["spam", "papelera"].includes(m.carpeta) ? "m.carpeta = ?" : "m.carpeta IN ('entrada', 'enviados', 'archivo') AND ? != ''";
  const ids = (await db.all(`SELECT m.id FROM cartas m WHERE m.buzon_id = ? AND m.hilo = ? AND (m.id = ? OR ${visibles}) ORDER BY m.en`, [m.buzon_id, m.hilo, id, m.carpeta])).map((f) => f.id as number);
  // El último y el que se abrió vienen con su texto; los de en medio, cuando se abran.
  await traerCuerpo(id);
  const ultimo = ids.at(-1)!;
  if (ultimo !== id) await traerCuerpo(ultimo);
  const { imagenes } = await ajustesBandeja();
  const filas = await db.all(`SELECT ${COLUMNAS}, m.cuerpo, m.reunion, (SELECT 1 FROM confiados c WHERE c.correo = m.de) confia FROM cartas m WHERE m.id IN (${ids.join(",")}) ORDER BY m.en`);
  const archivos = await db.all(`SELECT id, mensaje_id, nombre, peso, dentro, cid FROM adjuntos WHERE mensaje_id IN (${ids.join(",")}) ORDER BY id`);
  return filas.map(({ confia, reunion, ...f }: any) => ({ ...f, reunion: leerJson(reunion, null), confiado: !!confia || imagenes === "siempre" || f.carpeta === "enviados", archivos: archivos.filter((a) => a.mensaje_id === f.id) as Adjunto[] }));
}

/** Los que de verdad son de quien lo pide. */
export async function mios(quien: Quien, ids: number[]): Promise<number[]> {
  const suyos = (await misBuzones(quien)).map((b) => b.id);
  const limpios = ids.map(Number).filter(Number.isInteger).slice(0, 400);
  if (!suyos.length || !limpios.length) return [];
  return (await (await baseBandeja()).all(`SELECT id FROM cartas WHERE id IN (${limpios.join(",")}) AND buzon_id IN (${suyos.join(",")})`)).map((f) => f.id);
}
/** Todos los de esas conversaciones que están en la misma carpeta. */
export async function conversacion(ids: number[]): Promise<number[]> {
  if (!ids.length) return [];
  return (await (await baseBandeja()).all(`SELECT DISTINCT m.id FROM cartas m JOIN cartas x ON x.buzon_id = m.buzon_id AND x.hilo = m.hilo AND x.carpeta = m.carpeta WHERE x.id IN (${ids.join(",")})`)).map((f) => f.id);
}

export async function salidasDe(quien: Quien, estados: string[]) {
  const suyos = (await misBuzones(quien)).map((b) => b.id).join(",") || "0";
  return (await (await baseBandeja()).all(`SELECT * FROM salidas WHERE buzon_id IN (${suyos}) AND estado IN (${estados.map(() => "?")}) ORDER BY COALESCE(sale_en, actualizado_en) DESC LIMIT 200`, estados)).map(aSalida);
}

export async function herramientas() {
  const db = await baseBandeja();
  const [firmas, respuestas, reglas] = await Promise.all([db.all("SELECT * FROM firmas ORDER BY nombre"), db.all("SELECT * FROM respuestas ORDER BY nombre"), db.all("SELECT * FROM reglas ORDER BY id")]);
  return {
    firmas: firmas.map((f) => ({ ...f, datos: leerJson(f.datos, {}) })) as Firma[],
    respuestas: respuestas as Respuesta[],
    reglas: reglas.map((r) => ({ ...r, hacer: leerJson(r.hacer, {}) })) as Regla[],
    ajustes: await ajustesBandeja(),
  };
}
