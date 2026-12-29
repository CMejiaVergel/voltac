import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { crearReunion } from "@voltac/core/meetings";
import { hoy } from "@voltac/core/fechas";
import { dominioDe } from "@voltac/core/gestion/comun";
import { ajustesBandeja, baseBandeja, carpetaCorreo, leerJson } from "./base";
import { aTexto, direcciones, type Regla, type ReunionDelCorreo } from "./comun";
import { reunionDe } from "./reunion";
import { FalloZoho, dichoDe, remitentesDe, zoho } from "./zoho";

/* eslint-disable @typescript-eslint/no-explicit-any */

/** La copia de lo que hay en Zoho: primero lo nuevo, y con lo que sobre de cupo, la historia. */

const TIPOS: Record<string, string> = { inbox: "entrada", sent: "enviados", spam: "spam", trash: "papelera" };
const SIN_COPIA = new Set(["drafts", "templates", "outbox", "snoozed", "unsent"]);
const PAGINA = 200;

const llano = (t: unknown) => aTexto(String(t ?? "")).replace(/\s+/g, " ").trim();
const enTexto = (ms: unknown) => new Date(Number(ms) || Date.now()).toISOString().slice(0, 19).replace("T", " ");

export interface FilaBuzon {
  id: number;
  cuenta: string;
  direccion: string;
  carpetas: string;
}
type Zcarpetas = Record<string, { nombre: string; carpeta: string }>;

export async function leerCarpetas(b: FilaBuzon, fondo = true): Promise<Zcarpetas> {
  const mapa: Zcarpetas = {};
  for (const f of ((await zoho(b, "/folders", { fondo })) ?? []) as any[]) {
    const tipo = String(f.folderType ?? "").toLowerCase();
    if (SIN_COPIA.has(tipo)) continue;
    // Una carpeta que alguien creó en Zoho se ve aquí entre lo archivado.
    mapa[String(f.folderId)] = { nombre: String(f.folderName), carpeta: TIPOS[tipo] ?? "archivo" };
  }
  await (await baseBandeja()).run("UPDATE buzones SET carpetas = ? WHERE id = ?", [JSON.stringify(mapa), b.id]);
  b.carpetas = JSON.stringify(mapa);
  return mapa;
}

/** La carpeta de Zoho que hace de archivo; si no existe, se crea. */
export async function carpetaDe(b: FilaBuzon, cual: string): Promise<string> {
  let mapa = leerJson<Zcarpetas>(b.carpetas, {});
  const buscar = () => Object.entries(mapa).find(([, c]) => c.carpeta === cual && (cual !== "archivo" || c.nombre === "Archivo"))?.[0];
  if (!buscar()) mapa = await leerCarpetas(b, false);
  if (!buscar() && cual === "archivo") {
    await zoho(b, "/folders", { metodo: "POST", datos: { folderName: "Archivo" } });
    mapa = await leerCarpetas(b, false);
  }
  const zid = buscar();
  if (!zid) throw new FalloZoho("Zoho no tiene esa carpeta.");
  return zid;
}

async function anotar(b: FilaBuzon, m: any, zcarpeta: string, carpeta: string, historia: boolean): Promise<number | null> {
  const db = await baseBandeja();
  const zid = String(m.messageId);
  const salio = carpeta === "enviados";
  const de = direcciones(llanoCorreo(m.fromAddress))[0] ?? { nombre: "", correo: "" };
  const para = llanoCorreo(m.toAddress);
  const cc = llanoCorreo(m.ccAddress);
  const primero = direcciones([para, cc].join(","))[0]?.correo ?? "";
  const otro = salio || de.correo === b.direccion ? primero : de.correo;
  const hilo = m.threadId && String(m.threadId) !== "0" ? String(m.threadId) : zid;
  const ya = await db.get("SELECT id, (tocado_en > datetime('now', '-3 minutes')) reciente, guardado_en FROM cartas WHERE buzon_id = ? AND zid = ?", [b.id, zid]);
  const leido = String(m.status) === "1" || salio ? 1 : 0;
  const destacado = m.flagid && !/^(flag_not_set|0)$/i.test(String(m.flagid)) ? 1 : 0;
  if (ya) {
    // Lo que alguien acaba de cambiar aquí todavía puede no verse en Zoho.
    if (!ya.reciente && !ya.guardado_en) await db.run("UPDATE cartas SET zcarpeta = ?, carpeta = ?, hilo = ?, leido = ?, destacado = ? WHERE id = ?", [zcarpeta, carpeta, hilo, leido, destacado, ya.id]);
    return null;
  }
  const nombre = llano(m.sender);
  const { lastID } = await db.run(
    `INSERT OR IGNORE INTO cartas (buzon_id, zid, zcarpeta, carpeta, hilo, de_nombre, de, para, cc, otro, dominio, asunto, resumen, en, leido, destacado, adjuntos, peso, nuevo)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [b.id, zid, zcarpeta, carpeta, hilo, de.nombre || (nombre.includes("@") ? "" : nombre), de.correo, para, cc, otro, dominioDe(otro), llano(m.subject).replace(/^No Subject$/i, ""), llano(m.summary).slice(0, 300), enTexto(m.receivedTime ?? m.sentDateInGMT), leido, destacado, [true, 1, "1", "true"].includes(m.hasAttachment) ? 1 : 0, Number(m.size) || 0, historia ? 0 : 1],
  );
  return lastID ?? null;
}
/** Zoho entrega las direcciones escapadas: «&lt;laura@x.com&gt;». Quitar etiquetas aquí borraría el correo. */
function llanoCorreo(t: unknown): string {
  const s = String(t ?? "").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&#0?39;/g, "'").replace(/&amp;/gi, "&").trim();
  return /^not provided$/i.test(s) ? "" : s;
}

async function pagina(b: FilaBuzon, zcarpeta: string, desde: number): Promise<any[]> {
  return ((await zoho(b, `/messages/view?folderId=${zcarpeta}&start=${desde}&limit=${PAGINA}&includeto=true&sortBy=date&sortorder=false`, { fondo: true })) ?? []) as any[];
}

/** Lo más reciente de una carpeta. Lo que aquí figura en ella y allá ya no está, lo movieron o lo borraron. */
async function alDia(b: FilaBuzon, zcarpeta: string, carpeta: string): Promise<void> {
  const db = await baseBandeja();
  const recorrido = await db.get("SELECT * FROM recorridos WHERE buzon_id = ? AND zcarpeta = ?", [b.id, zcarpeta]);
  const lista = await pagina(b, zcarpeta, 1);
  for (const m of lista) await anotar(b, m, zcarpeta, carpeta, !recorrido);
  if (!recorrido) await db.run("INSERT INTO recorridos (buzon_id, zcarpeta, sigue, completa) VALUES (?, ?, ?, ?)", [b.id, zcarpeta, PAGINA + 1, lista.length < PAGINA ? 1 : 0]);
  const corte = lista.length < PAGINA ? "0000" : enTexto(Math.min(...lista.map((m) => Number(m.receivedTime))));
  const estan = new Set(lista.map((m) => String(m.messageId)));
  const faltan = (await db.all("SELECT id, zid FROM cartas WHERE buzon_id = ? AND zcarpeta = ? AND en > ? AND guardado_en IS NULL AND carpeta != 'fuera' AND (tocado_en IS NULL OR tocado_en < datetime('now', '-3 minutes'))", [b.id, zcarpeta, corte])).filter((f) => !estan.has(f.zid));
  // No se borra: si está en otra carpeta, vuelve a su lugar cuando le toque a esa.
  for (const f of faltan) await db.run("UPDATE cartas SET carpeta = 'fuera' WHERE id = ?", [f.id]);
}

async function historia(b: FilaBuzon, mapa: Zcarpetas): Promise<void> {
  const db = await baseBandeja();
  const r = (await db.all("SELECT * FROM recorridos WHERE buzon_id = ? AND completa = 0", [b.id])).find((x) => mapa[x.zcarpeta]);
  if (!r) return;
  const lista = await pagina(b, r.zcarpeta, r.sigue);
  for (const m of lista) await anotar(b, m, r.zcarpeta, mapa[r.zcarpeta].carpeta, true);
  await db.run("UPDATE recorridos SET sigue = sigue + ?, completa = ? WHERE buzon_id = ? AND zcarpeta = ?", [lista.length, lista.length < PAGINA ? 1 : 0, b.id, r.zcarpeta]);
}

/** De qué empresa es cada correo: primero por la persona, después por el dominio. */
export async function clasificar(): Promise<void> {
  const db = await baseBandeja();
  await db.run("UPDATE cartas SET empresa_id = (SELECT p.empresa_id FROM empresa_personas p WHERE p.correo = cartas.otro COLLATE NOCASE LIMIT 1) WHERE empresa_id IS NULL AND otro IN (SELECT lower(correo) FROM empresa_personas WHERE correo != '')");
  for (const e of await db.all("SELECT id, dominios FROM empresas WHERE dominios != '[]'")) {
    const suyos = leerJson<string[]>(e.dominios, []);
    if (suyos.length) await db.run(`UPDATE cartas SET empresa_id = ? WHERE empresa_id IS NULL AND dominio IN (${suyos.map(() => "?")})`, [e.id, ...suyos]);
  }
}

/* ── Contenido ────────────────────────────────────────────────────────── */

const suyo = async (id: number) => {
  const db = await baseBandeja();
  const m = await db.get("SELECT * FROM cartas WHERE id = ?", [id]);
  const b = m && (await db.get("SELECT * FROM buzones WHERE id = ?", [m.buzon_id]));
  return { db, m, b };
};

/** Trae el texto y la lista de archivos, una sola vez: después salen de aquí. */
export async function traerCuerpo(id: number, fondo = false): Promise<void> {
  const { db, m, b } = await suyo(id);
  if (!m || m.cuerpo !== null || m.guardado_en) return;
  const cuerpo = String((await zoho(b, `/folders/${m.zcarpeta}/messages/${m.zid}/content?includeBlockContent=true`, { fondo }))?.content ?? "");
  let calendario: string | null = null;
  if (m.adjuntos || /cid:|ImageDisplay/i.test(cuerpo)) {
    const info = (await zoho(b, `/folders/${m.zcarpeta}/messages/${m.zid}/attachmentinfo?includeInline=true`, { fondo })) ?? {};
    for (const [grupo, dentro] of [[info.attachments, 0], [info.inline, 1]] as const) {
      for (const a of (grupo ?? []) as any[]) await db.run("INSERT OR IGNORE INTO adjuntos (mensaje_id, zid, nombre, peso, cid, dentro) VALUES (?, ?, ?, ?, ?, ?)", [id, String(a.attachmentId), String(a.attachmentName ?? "archivo"), Number(a.attachmentSize) || 0, String(a.cid ?? a.contentId ?? "").replace(/^<|>$/g, ""), dentro]);
    }
    const ics = await db.get("SELECT id FROM adjuntos WHERE mensaje_id = ? AND nombre LIKE '%.ics' AND peso < 300000", [id]);
    if (ics && m.carpeta === "entrada") calendario = (await traerArchivo(ics.id, fondo).then((r) => readFile(r.ruta, "utf8")).catch(() => null)) as string | null;
  }
  const reunion = m.carpeta === "entrada" ? reunionDe(cuerpo, calendario, m.asunto) : null;
  await db.run("UPDATE cartas SET cuerpo = ?, reunion = COALESCE(reunion, ?) WHERE id = ?", [cuerpo, reunion && JSON.stringify(reunion), id]);
}

/** Un archivo de un correo, guardado en el servidor la primera vez que se abre. */
export async function traerArchivo(id: number, fondo = false): Promise<{ ruta: string; nombre: string; mensaje: number }> {
  const db = await baseBandeja();
  const a = await db.get("SELECT a.*, m.buzon_id, m.zid mzid, m.zcarpeta FROM adjuntos a JOIN cartas m ON m.id = a.mensaje_id WHERE a.id = ?", [id]);
  if (!a) throw new FalloZoho("Ese archivo ya no está.");
  if (a.ruta && (await stat(carpetaCorreo(a.ruta)).catch(() => null))) return { ruta: carpetaCorreo(a.ruta), nombre: a.nombre, mensaje: a.mensaje_id };
  const b = await db.get("SELECT * FROM buzones WHERE id = ?", [a.buzon_id]);
  const datos = await zoho(b, `/folders/${a.zcarpeta}/messages/${a.mzid}/${a.dentro ? `inline?contentId=${encodeURIComponent(a.cid)}` : `attachments/${a.zid}`}`, { crudo: true, fondo });
  if (!Buffer.isBuffer(datos)) throw new FalloZoho("Zoho no entregó el archivo.");
  const ruta = `archivos/${a.buzon_id}/${a.mensaje_id}/${a.id}`;
  await mkdir(dirname(carpetaCorreo(ruta)), { recursive: true });
  await writeFile(carpetaCorreo(ruta), datos);
  await db.run("UPDATE adjuntos SET ruta = ?, peso = ? WHERE id = ?", [ruta, datos.length, id]);
  return { ruta: carpetaCorreo(ruta), nombre: a.nombre, mensaje: a.mensaje_id };
}

/* ── Cambios ──────────────────────────────────────────────────────────── */

/** Marca o mueve en Zoho y aquí. Lo que ya vive en el servidor solo cambia aquí. */
export async function cambiar(ids: number[], que: { leido?: boolean; destacado?: boolean; carpeta?: string }, fondo = false): Promise<void> {
  const db = await baseBandeja();
  const filas = await db.all(`SELECT id, buzon_id, zid, zcarpeta, guardado_en FROM cartas WHERE id IN (${ids.map(() => "?")})`, ids);
  for (const buzon of new Set(filas.map((f) => f.buzon_id))) {
    const b = await db.get("SELECT * FROM buzones WHERE id = ?", [buzon]);
    const alla = filas.filter((f) => f.buzon_id === buzon && !f.guardado_en);
    const messageId = alla.map((f) => f.zid);
    const mandar = (datos: object) => (messageId.length ? zoho(b, "/updatemessage", { metodo: "PUT", datos: { ...datos, messageId }, fondo }) : undefined);
    if (que.leido !== undefined) await mandar({ mode: que.leido ? "markAsRead" : "markAsUnread" });
    if (que.destacado !== undefined) await mandar({ mode: "setFlag", flagid: que.destacado ? "important" : "flag_not_set" });
    if (que.carpeta && messageId.length) {
      const destfolderId = await carpetaDe(b, que.carpeta);
      await mandar({ mode: "moveMessage", destfolderId });
      await db.run(`UPDATE cartas SET zcarpeta = ? WHERE id IN (${alla.map(() => "?")})`, [destfolderId, ...alla.map((f) => f.id)]);
    }
  }
  const poner = Object.entries({ leido: que.leido === undefined ? undefined : Number(que.leido), destacado: que.destacado === undefined ? undefined : Number(que.destacado), carpeta: que.carpeta }).filter(([, v]) => v !== undefined);
  if (poner.length && ids.length) await db.run(`UPDATE cartas SET ${poner.map(([c]) => `${c} = ?`).join(", ")}, tocado_en = datetime('now') WHERE id IN (${ids.map(() => "?")})`, [...poner.map(([, v]) => v), ...ids]);
}

/* ── Lo que se hace solo con un correo que llega ──────────────────────── */

export async function aplicarReglas(id: number, soloOrdenar = false): Promise<void> {
  const db = await baseBandeja();
  const m = await db.get("SELECT * FROM cartas WHERE id = ?", [id]);
  const reglas: Regla[] = (await db.all("SELECT * FROM reglas WHERE activa = 1 ORDER BY id")).map((r) => ({ ...r, hacer: leerJson(r.hacer, {}) }));
  for (const r of reglas) {
    const donde = r.campo === "de" ? `${m.de} ${m.de_nombre}` : r.campo === "para" ? `${m.para} ${m.cc}` : m.asunto;
    if (!r.valor.trim() || !String(donde).toLowerCase().includes(r.valor.trim().toLowerCase())) continue;
    const { empresa_id, carpeta_id, leido, destacado, archivar } = r.hacer;
    if (empresa_id) await db.run("UPDATE cartas SET empresa_id = ? WHERE id = ?", [empresa_id, id]);
    if (carpeta_id) await db.run("UPDATE cartas SET carpeta_id = ? WHERE id = ?", [carpeta_id, id]);
    if (!soloOrdenar && (leido || destacado || archivar)) await cambiar([id], { ...(leido && { leido: true }), ...(destacado && { destacado: true }), ...(archivar && { carpeta: "archivo" }) }, true);
  }
}

/** Deja la reunión en el calendario y al asistente citado. */
export async function citarAsistente(id: number, r: ReunionDelCorreo, contexto: string): Promise<{ error?: string }> {
  const n = await crearReunion({ titulo: r.titulo, enlace: r.enlace, inicia_en: `${r.dia}T${r.hora}`, duracion_min: r.minutos, contexto_previo: contexto });
  if (!n.ok) return { error: n.error };
  await (await baseBandeja()).run("UPDATE cartas SET reunion = ? WHERE id = ?", [JSON.stringify({ ...r, estado: "si" }), id]);
  return {};
}

async function recibir(b: FilaBuzon): Promise<void> {
  const db = await baseBandeja();
  const { asisteSiempre } = await ajustesBandeja();
  for (const m of await db.all("SELECT id, hilo, carpeta, de, en FROM cartas WHERE buzon_id = ? AND nuevo = 1 ORDER BY id LIMIT 20", [b.id])) {
    if (m.carpeta === "entrada") {
      await db.run("UPDATE seguimientos SET cerrado_en = datetime('now') WHERE buzon_id = ? AND cerrado_en IS NULL AND lower(para) = ? AND desde <= ?", [b.id, m.de, m.en]);
      await aplicarReglas(m.id);
      await traerCuerpo(m.id, true);
      const f = await db.get("SELECT reunion, empresa_id, asunto FROM cartas WHERE id = ?", [m.id]);
      const r = leerJson<ReunionDelCorreo | null>(f.reunion, null);
      if (r?.estado === "preguntar" && r.hora && r.dia >= hoy() && asisteSiempre.includes(f.empresa_id)) await citarAsistente(m.id, r, `Invitación que llegó por correo de ${m.de}.`);
    }
    await db.run("UPDATE cartas SET nuevo = 0 WHERE id = ?", [m.id]);
  }
}

/* ── El recorrido ─────────────────────────────────────────────────────── */

const casa = globalThis as typeof globalThis & { __copias?: Map<number, { vuelta: number; en?: Promise<void> }> };

/** Pone un buzón al día. Si ya se está haciendo, espera a esa misma vuelta. */
export function copiar(buzon: number, completo = false): Promise<void> {
  casa.__copias ??= new Map();
  let c = casa.__copias.get(buzon);
  if (!c) casa.__copias.set(buzon, (c = { vuelta: 0 }));
  const mio = c;
  return (mio.en ??= (async () => {
    const db = await baseBandeja();
    const b = await db.get("SELECT * FROM buzones WHERE id = ?", [buzon]);
    if (!b) return;
    try {
      const n = mio.vuelta++;
      if (n % 60 === 0) {
        await leerCarpetas(b);
      }
      if (completo || n % 60 === 0) {
        const c = await zoho(b, "", { fondo: true });
        if (c?.accountId) await db.run("UPDATE buzones SET usado = ?, cupo = ?, remitentes = ? WHERE id = ?", [Number(c.usedStorage) || 0, Number(c.allowedStorage) || 0, JSON.stringify(remitentesDe(c)), b.id]);
      }
      const mapa = leerJson<Zcarpetas>(b.carpetas, {});
      for (const [zid, { carpeta }] of Object.entries(mapa)) if (carpeta === "entrada" || completo || n % 5 === 0) await alDia(b, zid, carpeta);
      await clasificar();
      await recibir(b);
      await historia(b, mapa);
      await clasificar();
      await db.run("UPDATE buzones SET problema = '', revisado_en = datetime('now') WHERE id = ?", [b.id]);
    } catch (e) {
      if (!(e instanceof FalloZoho)) console.error("[bandeja]", b.direccion, e);
      // Una pausa que pide Zoho no es un problema que alguien tenga que resolver.
      if (!(e instanceof FalloZoho && e.clase === "freno")) await db.run("UPDATE buzones SET problema = ? WHERE id = ?", [dichoDe(e), b.id]);
    }
  })().finally(() => void (mio.en = undefined)));
}
