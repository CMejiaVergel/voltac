import { createHash, randomBytes } from "node:crypto";
import { getDB } from "../db";
import { actualizarActividad, borrarActividad, crearActividad } from "../contenido";
import {
  ACTIVOS,
  ESTADOS,
  plataformaDe,
  type Acta,
  type Analisis,
  type Compromiso,
  type Consumo,
  type EstadoAgente,
  type EstadoReunion,
  type Mensaje,
  type Recomendacion,
  type Reunion,
  type Segmento,
} from "./tipos";

/**
 * Meetings: acceso a datos.
 *
 * Hay dos mitades que nunca se hablan directamente. El panel (servidor) guarda
 * y muestra; el agente (el PC del dueño) entra a la llamada y piensa con
 * Claude. El agente siempre es quien llama: el PC está detrás de un router
 * doméstico y el servidor no podría alcanzarlo.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */

type Resultado<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const FECHA_HORA = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** Reloj de pared de Colombia, UTC-5 todo el año. Ver la nota en `db.ts`. */
export function horaColombia(ms = Date.now()): string {
  return new Date(ms - 5 * 3600_000).toISOString().slice(0, 16);
}

function leerJson<T>(v: string | null): T | null {
  if (!v) return null;
  try {
    return JSON.parse(v) as T;
  } catch {
    return null;
  }
}

function aReunion(f: any): Reunion {
  return {
    id: f.id,
    titulo: f.titulo,
    plataforma: f.plataforma,
    enlace: f.enlace,
    inicia_en: f.inicia_en,
    duracion_min: f.duracion_min,
    asistir: Boolean(f.asistir),
    estado: f.estado,
    detalle_estado: f.detalle_estado,
    contexto_previo: f.contexto_previo,
    origen: f.origen,
    iniciada_en: f.iniciada_en,
    terminada_en: f.terminada_en,
    analisis: leerJson<Analisis>(f.analisis),
    acta: leerJson<Acta>(f.acta),
  };
}

const aCompromiso = (f: any): Compromiso => ({ ...f, hecho: Boolean(f.hecho) });

/* ── Reuniones ─────────────────────────────────────────────────────────── */

export async function reunionesEntre(desde: string, hasta: string): Promise<Reunion[]> {
  const db = await getDB();
  const filas = await db.all(
    `SELECT * FROM reu.reuniones WHERE inicia_en >= ? AND inicia_en <= ? ORDER BY inicia_en`,
    [`${desde}T00:00`, `${hasta}T23:59`],
  );
  return filas.map(aReunion);
}

export async function reunionPorId(id: number): Promise<Reunion | null> {
  const db = await getDB();
  const f = await db.get(`SELECT * FROM reu.reuniones WHERE id = ?`, [id]);
  return f ? aReunion(f) : null;
}

/**
 * La misma llamada puede llegar dos veces: escrita en el panel y por invitación.
 * Es la misma si comparte enlace y empieza con menos de una hora de diferencia.
 * Sin esto el asistente volvería a entrar por la copia al salir de la primera.
 */
async function mismaLlamada(enlace: string, inicia: string, origen: "panel" | "calendario") {
  const db = await getDB();
  return db.get(
    `SELECT id FROM reu.reuniones
     WHERE estado = 'programada' AND origen = ? AND substr(enlace, 1, instr(enlace || '?', '?') - 1) = ?
       AND abs(julianday(inicia_en) - julianday(?)) * 24 <= 1
     ORDER BY id LIMIT 1`,
    [origen, enlace.split("?")[0], inicia],
  );
}

export async function crearReunion(d: {
  titulo?: string;
  enlace?: string;
  inicia_en?: string;
  duracion_min?: number;
  contexto_previo?: string;
}): Promise<Resultado<{ id: number }>> {
  const enlace = String(d.enlace ?? "").trim();
  const plataforma = plataformaDe(enlace);
  if (!plataforma) return { ok: false, error: "El enlace tiene que ser de Google Meet, Teams o Zoom." };
  const inicia = d.inicia_en || horaColombia();
  if (!FECHA_HORA.test(inicia)) return { ok: false, error: "La fecha no tiene el formato esperado." };

  const db = await getDB();
  const contexto = d.contexto_previo?.trim() || null;
  const ya = await mismaLlamada(enlace, inicia, "calendario");
  if (ya) {
    await db.run(`UPDATE reu.reuniones SET contexto_previo = COALESCE(?, contexto_previo), asistir = 1 WHERE id = ?`, [contexto, ya.id]);
    return { ok: true, id: ya.id };
  }
  const r = await db.run(
    `INSERT INTO reu.reuniones (titulo, plataforma, enlace, inicia_en, duracion_min, contexto_previo, origen)
     VALUES (?, ?, ?, ?, ?, ?, 'panel')`,
    [
      String(d.titulo ?? "").trim() || "Reunión sin título",
      plataforma,
      enlace,
      inicia,
      limitarDuracion(d.duracion_min),
      contexto,
    ],
  );
  return { ok: true, id: r.lastID as number };
}

function limitarDuracion(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.min(Math.round(n), 60 * 12) : 60;
}

export async function actualizarReunion(id: number, d: Record<string, unknown>): Promise<Resultado> {
  const campos: string[] = [];
  const valores: unknown[] = [];
  const poner = (c: string, v: unknown) => {
    campos.push(`${c} = ?`);
    valores.push(v);
  };
  if (typeof d.titulo === "string") {
    if (!d.titulo.trim()) return { ok: false, error: "La reunión necesita un título." };
    poner("titulo", d.titulo.trim());
  }
  if (typeof d.enlace === "string") {
    const p = plataformaDe(d.enlace.trim());
    if (!p) return { ok: false, error: "El enlace tiene que ser de Google Meet, Teams o Zoom." };
    poner("enlace", d.enlace.trim());
    poner("plataforma", p);
  }
  if (typeof d.inicia_en === "string") {
    if (!FECHA_HORA.test(d.inicia_en)) return { ok: false, error: "La fecha no tiene el formato esperado." };
    poner("inicia_en", d.inicia_en);
  }
  if (d.duracion_min !== undefined) poner("duracion_min", limitarDuracion(d.duracion_min));
  if (typeof d.asistir === "boolean") poner("asistir", d.asistir ? 1 : 0);
  if (typeof d.contexto_previo === "string") poner("contexto_previo", d.contexto_previo.trim() || null);
  if (!campos.length) return { ok: true };
  const db = await getDB();
  await db.run(`UPDATE reu.reuniones SET ${campos.join(", ")} WHERE id = ?`, [...valores, id]);
  return { ok: true };
}

/**
 * Borra una reunión con todo lo suyo.
 *
 * Una reunión que vino del calendario se marca cancelada en vez de borrarse:
 * si desapareciera la fila, la siguiente lectura del calendario la volvería a
 * crear y el asistente entraría a la llamada de la que se le quiso sacar.
 */
export async function borrarReunion(id: number): Promise<void> {
  const db = await getDB();
  const f = await db.get(`SELECT origen FROM reu.reuniones WHERE id = ?`, [id]);
  if (!f) return;
  for (const t of ["segmentos", "recomendaciones", "mensajes", "consumo", "cuota"]) {
    await db.run(`DELETE FROM reu.${t} WHERE reunion_id = ?`, [id]);
  }
  const conCita = await db.all(
    `SELECT actividad_id FROM reu.compromisos WHERE reunion_id = ? AND actividad_id IS NOT NULL`,
    [id],
  );
  for (const c of conCita) await borrarActividad(c.actividad_id);
  await db.run(`DELETE FROM reu.compromisos WHERE reunion_id = ?`, [id]);
  if (f.origen === "calendario") {
    await db.run(
      `UPDATE reu.reuniones SET estado = 'cancelada', asistir = 0, orden = NULL, analisis = NULL, acta = NULL,
         contexto_previo = NULL WHERE id = ?`,
      [id],
    );
  } else {
    await db.run(`DELETE FROM reu.reuniones WHERE id = ?`, [id]);
  }
}

/** Todo lo nuevo desde una revisión. Es lo que la sala en vivo pide cada dos segundos. */
export async function novedades(id: number, desdeRev: number, desdeRec: number) {
  const db = await getDB();
  const [segmentos, recomendaciones, mensajes, compromisos, porTipo, lecturas] = await Promise.all([
    db.all<Segmento[]>(
      `SELECT id, rev, hablante, texto, segundo FROM reu.segmentos
       WHERE reunion_id = ? AND rev > ? ORDER BY id`,
      [id, desdeRev],
    ),
    db.all<Recomendacion[]>(
      `SELECT id, tipo, titulo, texto, segundo FROM reu.recomendaciones
       WHERE reunion_id = ? AND id > ? ORDER BY id`,
      [id, desdeRec],
    ),
    db.all(`SELECT id, pregunta, respuesta, error FROM reu.mensajes WHERE reunion_id = ? ORDER BY id`, [id]),
    db.all(`SELECT * FROM reu.compromisos WHERE reunion_id = ? ORDER BY fecha IS NULL, fecha, id`, [id]),
    db.all(
      `SELECT tipo, COUNT(*) AS consultas, SUM(entrada) AS entrada, SUM(salida) AS salida
       FROM reu.consumo WHERE reunion_id = ? GROUP BY tipo ORDER BY tipo = 'acta', tipo = 'chat'`,
      [id],
    ),
    db.all(`SELECT * FROM reu.cuota WHERE reunion_id = ? ORDER BY id`, [id]),
  ]);
  const consumo: Consumo = { porTipo, antes: lecturas[0] ?? null, despues: lecturas.length > 1 ? lecturas[lecturas.length - 1] : null };
  return {
    consumo,
    segmentos,
    recomendaciones,
    mensajes: mensajes.map((m: any): Mensaje => ({ ...m, error: Boolean(m.error) })),
    compromisos: compromisos.map(aCompromiso),
  };
}

export async function segmentosDe(id: number): Promise<Segmento[]> {
  const db = await getDB();
  return db.all<Segmento[]>(
    `SELECT id, rev, hablante, texto, segundo FROM reu.segmentos WHERE reunion_id = ? ORDER BY id`,
    [id],
  );
}

/* ── Órdenes del panel hacia el agente ─────────────────────────────────── */

export async function ordenar(id: number, accion: string, texto?: string): Promise<Resultado> {
  const db = await getDB();
  const r = await reunionPorId(id);
  if (!r) return { ok: false, error: "Esa reunión ya no existe." };
  const activa = ACTIVOS.includes(r.estado);

  switch (accion) {
    case "entrar":
      if (activa || r.estado === "procesando") return { ok: false, error: "El asistente ya está con esta reunión." };
      await db.run(
        `UPDATE reu.reuniones SET estado = 'programada', asistir = 1, orden = 'entrar', detalle_estado = NULL WHERE id = ?`,
        [id],
      );
      return { ok: true };
    case "salir":
      if (activa) await db.run(`UPDATE reu.reuniones SET orden = 'salir' WHERE id = ?`, [id]);
      else await db.run(`UPDATE reu.reuniones SET orden = NULL, asistir = 0 WHERE id = ?`, [id]);
      return { ok: true };
    case "analizar":
      if (r.estado !== "en_curso") return { ok: false, error: "La reunión no está en curso." };
      await db.run(`UPDATE reu.reuniones SET orden = 'analizar' WHERE id = ?`, [id]);
      return { ok: true };
    case "acta": {
      if (activa) return { ok: false, error: "El acta se genera al terminar la reunión." };
      const n = await db.get(`SELECT COUNT(*) AS n FROM reu.segmentos WHERE reunion_id = ?`, [id]);
      if (!n.n) return { ok: false, error: "No hay transcripción con la que hacer el acta." };
      await db.run(`UPDATE reu.reuniones SET estado = 'procesando', detalle_estado = NULL WHERE id = ?`, [id]);
      return { ok: true };
    }
    case "preguntar": {
      const p = (texto ?? "").trim().slice(0, 2000);
      if (!p) return { ok: false, error: "Escribe la pregunta." };
      await db.run(`INSERT INTO reu.mensajes (reunion_id, pregunta) VALUES (?, ?)`, [id, p]);
      return { ok: true };
    }
    default:
      return { ok: false, error: "Acción desconocida." };
  }
}

/* ── Pendientes ────────────────────────────────────────────────────────── */

export async function compromisosAbiertos(): Promise<Compromiso[]> {
  const db = await getDB();
  const filas = await db.all(
    `SELECT c.*, r.titulo AS reunion_titulo FROM reu.compromisos c
     JOIN reu.reuniones r ON r.id = c.reunion_id
     WHERE c.hecho = 0 ORDER BY c.fecha IS NULL, c.fecha, c.id LIMIT 100`,
  );
  return filas.map(aCompromiso);
}

/** Lleva la fecha del pendiente al calendario de actividades, creando o moviendo la cita. */
async function agendar(c: Compromiso, quien: string): Promise<void> {
  const db = await getDB();
  if (!c.fecha) {
    if (c.actividad_id) {
      await borrarActividad(c.actividad_id);
      await db.run(`UPDATE reu.compromisos SET actividad_id = NULL WHERE id = ?`, [c.id]);
    }
    return;
  }
  const datos = {
    titulo: c.descripcion.slice(0, 160),
    inicia_en: `${c.fecha}T09:00`,
    estado: c.hecho ? ("hecha" as const) : ("planificada" as const),
    responsable: c.responsable,
  };
  if (c.actividad_id) {
    await actualizarActividad(c.actividad_id, datos);
    return;
  }
  const r = await crearActividad(
    { ...datos, marca: "ambas", tipo: "recordatorio", duracion_min: 30, todo_el_dia: true, notas: "Pendiente de reunión" },
    quien,
  );
  if (r.ok) await db.run(`UPDATE reu.compromisos SET actividad_id = ? WHERE id = ?`, [r.id, c.id]);
}

export async function actualizarCompromiso(
  id: number,
  d: Record<string, unknown>,
  quien: string,
): Promise<Resultado> {
  const db = await getDB();
  const f = await db.get(`SELECT * FROM reu.compromisos WHERE id = ?`, [id]);
  if (!f) return { ok: false, error: "Ese pendiente ya no existe." };
  const c = aCompromiso(f);
  if (typeof d.hecho === "boolean") c.hecho = d.hecho;
  if (typeof d.descripcion === "string" && d.descripcion.trim()) c.descripcion = d.descripcion.trim();
  if (typeof d.responsable === "string") c.responsable = d.responsable.trim() || null;
  if (d.fecha === null || d.fecha === "") c.fecha = null;
  else if (typeof d.fecha === "string") {
    if (!FECHA.test(d.fecha)) return { ok: false, error: "Fecha inválida." };
    c.fecha = d.fecha;
  }
  await db.run(
    `UPDATE reu.compromisos SET hecho = ?, descripcion = ?, responsable = ?, fecha = ? WHERE id = ?`,
    [c.hecho ? 1 : 0, c.descripcion, c.responsable, c.fecha, id],
  );
  await agendar(c, quien);
  return { ok: true };
}

/* ── Agente: credencial y presencia ────────────────────────────────────── */

const huella = (clave: string) => createHash("sha256").update(clave).digest("hex");

/**
 * Crea la clave del agente y anula la anterior.
 *
 * No usa `api_keys`: esa tabla abre prospectos y eventos de WhatsApp, y el
 * asistente comercial no tiene por qué poder leer actas. Se guarda solo la
 * huella, así que una copia de la base no sirve para entrar.
 */
export async function nuevaClaveAgente(): Promise<string> {
  const clave = `voltac_reu_${randomBytes(32).toString("hex")}`;
  const db = await getDB();
  await db.run(
    `INSERT INTO reu.agente (id, clave_hash) VALUES (1, ?)
     ON CONFLICT(id) DO UPDATE SET clave_hash = excluded.clave_hash, visto_en = NULL`,
    [huella(clave)],
  );
  return clave;
}

export async function claveAgenteValida(cabecera: string | null): Promise<boolean> {
  if (!cabecera?.startsWith("Bearer voltac_reu_")) return false;
  const db = await getDB();
  return Boolean(
    await db.get(`SELECT id FROM reu.agente WHERE id = 1 AND clave_hash = ?`, [huella(cabecera.slice(7))]),
  );
}

export async function estadoAgente(): Promise<EstadoAgente> {
  const db = await getDB();
  const f = await db.get(
    `SELECT visto_en, claude, calendario, (julianday('now') - julianday(visto_en)) * 86400 AS hace
     FROM reu.agente WHERE id = 1`,
  );
  const cuota = await db.get(`SELECT * FROM reu.cuota ORDER BY id DESC LIMIT 1`);
  return {
    cuota: cuota ?? null,
    configurado: Boolean(f),
    conectado: Boolean(f?.visto_en) && f.hace < 20,
    visto_en: f?.visto_en ?? null,
    claude: f?.claude ?? null,
    calendario: f?.calendario ?? null,
  };
}

/* ── Agente: lo que llama ──────────────────────────────────────────────── */

const resumenAgente = (r: Reunion) => ({
  id: r.id,
  titulo: r.titulo,
  plataforma: r.plataforma,
  enlace: r.enlace,
  estado: r.estado,
  contexto_previo: r.contexto_previo,
  iniciada_en: r.iniciada_en,
  inicia_en: r.inicia_en,
  duracion_min: r.duracion_min,
});

/**
 * Latido del agente: dice que vive y se lleva lo que tiene que hacer.
 *
 * Las reuniones activas o a medio procesar que el agente NO dice tener son las
 * que dejó a medias al cerrarse; se le devuelven para que las retome.
 */
async function pulso(d: any) {
  const db = await getDB();
  const texto = (v: unknown) => (typeof v === "string" ? v.slice(0, 200) : null);
  await db.run(`UPDATE reu.agente SET visto_en = datetime('now'), claude = ?, calendario = ? WHERE id = 1`, [
    texto(d.claude),
    texto(d.calendario),
  ]);

  const tiene = new Set<number>((Array.isArray(d.activas) ? d.activas : []).map(Number));
  const ahora = horaColombia();
  const enUnMinuto = horaColombia(Date.now() + 60_000);

  const candidatas = (
    await db.all(
      `SELECT * FROM reu.reuniones
       WHERE estado IN ('entrando','sala_espera','en_curso','procesando')
          OR (estado = 'programada' AND asistir = 1 AND (orden = 'entrar' OR (
                inicia_en <= ? AND strftime('%Y-%m-%dT%H:%M', inicia_en, '+' || duracion_min || ' minutes') > ?)))
       ORDER BY orden = 'entrar' DESC, inicia_en`,
      [enUnMinuto, ahora],
    )
  )
    .map(aReunion)
    .filter((r) => !tiene.has(r.id));

  const conOrden = await db.all(
    `SELECT id, orden FROM reu.reuniones WHERE orden IN ('salir','analizar')`,
  );
  const ordenes = conOrden.filter((o: any) => tiene.has(o.id));
  for (const o of ordenes) await db.run(`UPDATE reu.reuniones SET orden = NULL WHERE id = ?`, [o.id]);
  /* Si la borraron del panel mientras el asistente estaba dentro, que salga. */
  for (const id of tiene) {
    const f = await db.get(`SELECT estado FROM reu.reuniones WHERE id = ?`, [id]);
    if (!f || f.estado === "cancelada") ordenes.push({ id, orden: "salir" });
  }

  const preguntas = await db.all(
    `SELECT id, reunion_id, pregunta FROM reu.mensajes WHERE respuesta IS NULL ORDER BY id LIMIT 5`,
  );

  return {
    entrar: candidatas.filter((r) => r.estado !== "procesando").map(resumenAgente),
    actas: candidatas.filter((r) => r.estado === "procesando").map(resumenAgente),
    ordenes,
    preguntas,
  };
}

async function guardarEstado(d: any) {
  if (!(ESTADOS as readonly string[]).includes(d.estado)) throw new Error("Estado desconocido");
  const estado = d.estado as EstadoReunion;
  const db = await getDB();
  await db.run(
    `UPDATE reu.reuniones SET estado = ?, detalle_estado = ?,
       orden = CASE WHEN orden = 'entrar' THEN NULL ELSE orden END,
       iniciada_en = CASE WHEN ? = 'en_curso' THEN COALESCE(iniciada_en, ?) ELSE iniciada_en END,
       terminada_en = CASE ? WHEN 'procesando' THEN COALESCE(terminada_en, ?) WHEN 'en_curso' THEN NULL ELSE terminada_en END
     WHERE id = ?`,
    [estado, d.detalle ? String(d.detalle).slice(0, 300) : null, estado, horaColombia(), estado, horaColombia(), d.id],
  );
  return {};
}

/**
 * Subtítulos nuevos o corregidos.
 *
 * La plataforma reescribe la última frase mientras la persona habla, así que
 * cada trozo viaja con una clave propia y se sustituye en vez de añadirse.
 * `rev` crece con cada cambio: es lo que permite al panel pedir solo lo nuevo.
 */
async function guardarSegmentos(d: any) {
  const db = await getDB();
  for (const s of (d.segmentos ?? []).slice(0, 200)) {
    await db.run(
      `INSERT INTO reu.segmentos (reunion_id, clave, rev, hablante, texto, segundo)
       VALUES (?1, ?2, (SELECT COALESCE(MAX(rev), 0) + 1 FROM reu.segmentos WHERE reunion_id = ?1), ?3, ?4, ?5)
       ON CONFLICT(reunion_id, clave) DO UPDATE SET
         rev = excluded.rev, texto = excluded.texto, hablante = excluded.hablante`,
      [
        d.id,
        String(s.clave).slice(0, 80),
        String(s.hablante || "Sin identificar").slice(0, 120),
        String(s.texto ?? "").slice(0, 4000),
        Math.max(0, Math.floor(Number(s.segundo) || 0)),
      ],
    );
  }
  return {};
}

async function guardarAnalisis(d: any) {
  const db = await getDB();
  await db.run(`UPDATE reu.reuniones SET analisis = ? WHERE id = ?`, [JSON.stringify(d.analisis), d.id]);
  for (const r of (d.recomendaciones ?? []).slice(0, 3)) {
    await db.run(
      `INSERT INTO reu.recomendaciones (reunion_id, tipo, titulo, texto, segundo) VALUES (?, ?, ?, ?, ?)`,
      [d.id, String(r.tipo), String(r.titulo).slice(0, 160), String(r.texto).slice(0, 1200), Math.floor(d.segundo || 0)],
    );
  }
  return {};
}

async function guardarConsumo(d: any) {
  if (!["vivo", "chat", "acta"].includes(d.tipo)) throw new Error("Tipo de consulta desconocido");
  const db = await getDB();
  const n = (v: unknown) => Math.max(0, Math.round(Number(v) || 0));
  // El SELECT evita dejar filas sueltas si la reunión se borró mientras tanto.
  await db.run(
    `INSERT INTO reu.consumo (reunion_id, tipo, modelo, entrada, salida) SELECT id, ?, ?, ?, ? FROM reu.reuniones WHERE id = ?`,
    [d.tipo, String(d.modelo ?? "").slice(0, 60), n(d.entrada), n(d.salida), d.id],
  );
  return {};
}

async function guardarCuota(d: any) {
  const db = await getDB();
  const n = (v: any) => (Number.isFinite(v?.usado) ? Math.round(v.usado) : null);
  const t = (v: any) => (typeof v?.reinicia === "string" ? v.reinicia.slice(0, 60) : null);
  await db.run(
    `INSERT INTO reu.cuota (reunion_id, sesion, sesion_reinicia, semana, semana_reinicia, leida_en) VALUES (?, ?, ?, ?, ?, ?)`,
    [Number(d.id) || null, n(d.sesion), t(d.sesion), n(d.semana), t(d.semana), horaColombia()],
  );
  return {};
}

async function guardarRespuesta(d: any) {
  const db = await getDB();
  await db.run(`UPDATE reu.mensajes SET respuesta = ?, error = ? WHERE id = ?`, [
    String(d.respuesta ?? "").slice(0, 8000),
    d.error ? 1 : 0,
    d.id,
  ]);
  return {};
}

/**
 * Guarda el acta y agenda los pendientes.
 *
 * Al regenerar un acta se reemplazan los pendientes abiertos, con sus citas,
 * pero no los que ya se marcaron hechos: rehacer un documento no puede
 * resucitar trabajo terminado.
 */
async function guardarActa(d: any) {
  const db = await getDB();
  const acta = d.acta as Acta;
  const r = await reunionPorId(Number(d.id));
  if (!r) throw new Error("Esa reunión ya no existe");

  const viejos = await db.all(`SELECT * FROM reu.compromisos WHERE reunion_id = ? AND hecho = 0`, [r.id]);
  for (const v of viejos) if (v.actividad_id) await borrarActividad(v.actividad_id);
  await db.run(`DELETE FROM reu.compromisos WHERE reunion_id = ? AND hecho = 0`, [r.id]);
  const hechos = new Set(
    (await db.all(`SELECT descripcion FROM reu.compromisos WHERE reunion_id = ?`, [r.id])).map((h: any) => h.descripcion),
  );

  for (const p of acta.pendientes ?? []) {
    if (hechos.has(p.descripcion)) continue;
    const fecha = p.fecha && FECHA.test(p.fecha) ? p.fecha : null;
    const ins = await db.run(
      `INSERT INTO reu.compromisos (reunion_id, descripcion, responsable, fecha) VALUES (?, ?, ?, ?)`,
      [r.id, p.descripcion, p.responsable || null, fecha],
    );
    const fila = await db.get(`SELECT * FROM reu.compromisos WHERE id = ?`, [ins.lastID]);
    await agendar(aCompromiso(fila), "Meetings");
  }
  await db.run(
    `UPDATE reu.reuniones SET acta = ?, estado = 'lista', detalle_estado = NULL,
       titulo = CASE WHEN titulo = 'Reunión sin título' THEN ? ELSE titulo END WHERE id = ?`,
    [JSON.stringify(acta), acta.titulo || r.titulo, r.id],
  );
  return {};
}

/**
 * Reuniones leídas del calendario del dueño.
 *
 * Solo se tocan las que siguen `programada`: mover en Google una reunión que ya
 * empezó no debe cambiar nada aquí. `asistir` tampoco se pisa, porque apagarlo
 * es una decisión de la persona.
 */
async function guardarCalendario(d: any) {
  const db = await getDB();
  const vistos: string[] = [];
  for (const e of (d.eventos ?? []).slice(0, 300)) {
    const plataforma = plataformaDe(String(e.enlace));
    if (!plataforma || !FECHA_HORA.test(e.inicia_en) || !e.uid) continue;
    vistos.push(String(e.uid));
    // Si ya se había escrito en el panel, pasa a seguir al calendario y conserva su contexto.
    if (!(await db.get(`SELECT 1 FROM reu.reuniones WHERE uid = ?`, [String(e.uid)]))) {
      const escrita = await mismaLlamada(String(e.enlace), e.inicia_en, "panel");
      if (escrita) await db.run(`UPDATE reu.reuniones SET uid = ?, origen = 'calendario' WHERE id = ?`, [String(e.uid), escrita.id]);
    }
    await db.run(
      `INSERT INTO reu.reuniones (uid, titulo, plataforma, enlace, inicia_en, duracion_min, contexto_previo, origen)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'calendario')
       ON CONFLICT(uid) DO UPDATE SET titulo = excluded.titulo, plataforma = excluded.plataforma,
         enlace = excluded.enlace, inicia_en = excluded.inicia_en, duracion_min = excluded.duracion_min
       WHERE estado = 'programada'`,
      [
        String(e.uid),
        String(e.titulo || "Reunión sin título").slice(0, 200),
        plataforma,
        String(e.enlace),
        e.inicia_en,
        limitarDuracion(e.duracion_min),
        e.descripcion ? String(e.descripcion).slice(0, 3000) : null,
      ],
    );
  }
  /* Lo que ya no está en el calendario se canceló allí. Solo hacia adelante y
     dentro de la ventana que el agente leyó. */
  if (FECHA_HORA.test(d.desde ?? "") && FECHA_HORA.test(d.hasta ?? "")) {
    const futuras = await db.all(
      `SELECT id, uid FROM reu.reuniones
       WHERE origen = 'calendario' AND estado = 'programada' AND inicia_en > ? AND inicia_en < ?`,
      [d.desde, d.hasta],
    );
    for (const f of futuras) {
      if (!vistos.includes(f.uid)) await db.run(`DELETE FROM reu.reuniones WHERE id = ?`, [f.id]);
    }
  }
  return { recibidas: vistos.length };
}

async function leer(d: any) {
  const reunion = await reunionPorId(Number(d.id));
  if (!reunion) throw new Error("Esa reunión no existe");
  return { reunion, segmentos: await segmentosDe(reunion.id) };
}

async function listar() {
  const db = await getDB();
  const filas = await db.all(
    `SELECT id, titulo, plataforma, inicia_en, estado FROM reu.reuniones
     WHERE estado != 'cancelada' ORDER BY inicia_en DESC LIMIT 60`,
  );
  return { reuniones: filas };
}

export const ACCIONES_AGENTE: Record<string, (d: any) => Promise<object>> = {
  pulso,
  estado: guardarEstado,
  segmentos: guardarSegmentos,
  analisis: guardarAnalisis,
  respuesta: guardarRespuesta,
  acta: guardarActa,
  calendario: guardarCalendario,
  consumo: guardarConsumo,
  cuota: guardarCuota,
  leer,
  listar,
};
