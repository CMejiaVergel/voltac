import { randomUUID } from "node:crypto";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { verInstante } from "@voltac/core/fechas";
import { enSqlite } from "@/lib/correos/base";
import { ajustesBandeja, baseBandeja, carpetaCorreo, leerJson } from "./base";
import { DISENOS, correoValido, direcciones, type Archivo, type DatosFirma, type Salida } from "./comun";
import { cambiar, copiar, traerArchivo, traerCuerpo } from "./copiar";
import { armar } from "./diseno";
import { FalloZoho, dichoDe, zoho } from "./zoho";

/** Borradores y envíos. Todo sale de una fila: así se puede programar, y arrepentirse a tiempo. */

/* eslint-disable @typescript-eslint/no-explicit-any */
export const aSalida = (f: any): Salida => ({ ...f, adjuntos: leerJson(f.adjuntos, []) });
const TOPE = 20 * 1024 * 1024;
const REF = /^[0-9a-f-]{36}$/;

export async function guardarSubido(nombre: string, datos: Uint8Array): Promise<Archivo> {
  if (datos.length > TOPE) throw new FalloZoho("Ese archivo pesa más de 20 MB. Compártelo con un enlace.");
  const ref = randomUUID();
  await mkdir(carpetaCorreo("subidos"), { recursive: true });
  await writeFile(carpetaCorreo("subidos", ref), datos);
  return { ref, nombre: nombre.replace(/[\\/:*?"<>|\r\n]/g, "-").slice(0, 160) || "archivo", peso: datos.length };
}

export type DatosSalida = Partial<Pick<Salida, "de" | "para" | "cc" | "cco" | "asunto" | "cuerpo" | "diseno" | "boton" | "enlace" | "firma_id" | "adjuntos" | "modo" | "mensaje_id" | "recordar" | "origen">> & { buzon_id: number };

/** Crea o actualiza un borrador. Uno que ya va saliendo no se deja cambiar. */
export async function guardarBorrador(id: number | null, d: DatosSalida, autor: string): Promise<{ id?: number; error?: string }> {
  const db = await baseBandeja();
  const b = await db.get("SELECT direccion, remitentes FROM buzones WHERE id = ?", [d.buzon_id]);
  if (!b) return { error: "Ese buzón ya no está." };
  const posibles = leerJson<{ correo: string }[]>(b.remitentes, []).map((r) => r.correo);
  const adjuntos: Archivo[] = [];
  for (const a of (d.adjuntos ?? []).slice(0, 30)) {
    if (!REF.test(a.ref)) continue;
    const s = await stat(carpetaCorreo("subidos", a.ref)).catch(() => null);
    if (s) adjuntos.push({ ref: a.ref, nombre: String(a.nombre).slice(0, 160), peso: s.size });
  }
  const valores: Record<string, unknown> = {
    buzon_id: d.buzon_id,
    de: posibles.includes(String(d.de)) ? d.de : b.direccion,
    para: String(d.para ?? "").slice(0, 4000),
    cc: String(d.cc ?? "").slice(0, 4000),
    cco: String(d.cco ?? "").slice(0, 4000),
    asunto: String(d.asunto ?? "").replace(/[\r\n]+/g, " ").slice(0, 300),
    cuerpo: String(d.cuerpo ?? "").slice(0, 400_000),
    diseno: d.diseno && d.diseno in DISENOS ? d.diseno : "sencillo",
    boton: String(d.boton ?? "").slice(0, 80),
    enlace: String(d.enlace ?? "").slice(0, 1000),
    firma_id: d.firma_id ?? null,
    adjuntos: JSON.stringify(adjuntos),
    modo: ["responder", "todos", "reenviar"].includes(String(d.modo)) ? d.modo : "nuevo",
    mensaje_id: d.mensaje_id ?? null,
    recordar: Math.max(0, Math.min(90, Math.round(Number(d.recordar) || 0))),
  };
  const campos = Object.keys(valores);
  if (id) {
    const r = await db.run(`UPDATE salidas SET ${campos.map((c) => `${c} = ?`).join(", ")}, estado = 'borrador', sale_en = NULL, error = '', actualizado_en = datetime('now') WHERE id = ? AND estado IN ('borrador', 'error', 'cola')`, [...campos.map((c) => valores[c]), id]);
    return r.changes ? { id } : { error: "Ese correo ya salió." };
  }
  const { lastID } = await db.run(`INSERT INTO salidas (${campos.join(", ")}, autor, origen) VALUES (${campos.map(() => "?").join(", ")}, ?, ?)`, [...campos.map((c) => valores[c]), autor, d.origen === "asistente" ? "asistente" : "persona"]);
  return { id: lastID };
}

export const leerSalida = async (id: number): Promise<Salida | null> => {
  const f = await (await baseBandeja()).get("SELECT * FROM salidas WHERE id = ?", [id]);
  return f ? aSalida(f) : null;
};

/** Lo pone en la fila. Sin fecha, sale cuando pase el tiempo de arrepentirse. */
export async function enviar(id: number, cuando: Date | null): Promise<{ error?: string; sale?: string }> {
  const s = await leerSalida(id);
  if (!s) return { error: "Ese borrador ya no está." };
  const todos = [s.para, s.cc, s.cco].flatMap(direcciones);
  if (!direcciones(s.para).length) return { error: "Escribe a quién va." };
  const mal = todos.find((d) => !correoValido(d.correo));
  if (mal) return { error: `«${mal.correo}» no es un correo completo.` };
  if (!s.asunto.trim() && !s.cuerpo.replace(/<[^>]*>/g, "").trim() && !s.adjuntos.length) return { error: "El correo está vacío." };
  if (s.diseno === "boton" && (!s.boton.trim() || !/^https?:\/\/\S+\.\S+/i.test(s.enlace))) return { error: "Al botón le falta el texto o un enlace que empiece por https://." };
  if (s.adjuntos.reduce((n, a) => n + a.peso, 0) > TOPE) return { error: "Los archivos suman más de 20 MB. Quita alguno o compártelo con un enlace." };
  if (cuando && +cuando < Date.now() + 60_000) return { error: "Esa hora ya pasó." };
  const sale = cuando ?? new Date(Date.now() + (await ajustesBandeja()).deshacer * 1000);
  const r = await (await baseBandeja()).run("UPDATE salidas SET estado = 'cola', sale_en = ?, error = '', actualizado_en = datetime('now') WHERE id = ? AND estado IN ('borrador', 'error', 'cola')", [enSqlite(sale), id]);
  return r.changes ? { sale: enSqlite(sale) } : { error: "Ese correo ya salió." };
}

/** Lo saca de la fila y lo deja como borrador, si todavía no salía. */
export async function detener(id: number): Promise<{ error?: string }> {
  const r = await (await baseBandeja()).run("UPDATE salidas SET estado = 'borrador', sale_en = NULL WHERE id = ? AND estado = 'cola'", [id]);
  return r.changes ? {} : { error: "Ya había salido." };
}

/** Solo las direcciones: el nombre de quien escribe lo pone Zoho con el que tiene la cuenta. */
const lista = (t: string) => [...new Set(direcciones(t).map((d) => d.correo))].join(",");

async function sacar(id: number): Promise<void> {
  const db = await baseBandeja();
  const s = (await leerSalida(id))!;
  const b = await db.get("SELECT * FROM buzones WHERE id = ?", [s.buzon_id]);
  const firma = s.firma_id ? await db.get("SELECT datos FROM firmas WHERE id = ?", [s.firma_id]) : null;
  let cita: Parameters<typeof armar>[0]["cita"];
  let responde: { zid: string } | null = null;
  const archivos = [...s.adjuntos];
  const extra: { nombre: string; ruta: string }[] = [];
  if (s.mensaje_id && s.modo !== "nuevo") {
    await traerCuerpo(s.mensaje_id);
    const m = await db.get("SELECT * FROM cartas WHERE id = ? AND buzon_id = ?", [s.mensaje_id, s.buzon_id]);
    if (m) {
      cita = { de: m.de_nombre ? `${m.de_nombre} <${m.de}>` : m.de, cuando: verInstante(m.en, { day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit" }), html: m.cuerpo ?? "", reenvio: s.modo === "reenviar", asunto: m.asunto, para: m.para };
      if (s.modo === "reenviar") for (const a of await db.all("SELECT id FROM adjuntos WHERE mensaje_id = ? AND dentro = 0", [m.id])) extra.push(await traerArchivo(a.id));
      // Responder con su mensaje mantiene la conversación unida, también para quien la recibe.
      else if (!m.guardado_en) responde = { zid: m.zid };
    }
  }
  const attachments = [];
  for (const a of [...archivos.map((x) => ({ nombre: x.nombre, ruta: carpetaCorreo("subidos", x.ref) })), ...extra]) {
    const r = await zoho(b, `/messages/attachments?fileName=${encodeURIComponent(a.nombre)}&isInline=false`, { metodo: "POST", cuerpo: await readFile(a.ruta) });
    const u = Array.isArray(r) ? r[0] : r;
    if (!u?.storeName) throw new FalloZoho(`Zoho no recibió el archivo «${a.nombre}».`);
    attachments.push({ storeName: u.storeName, attachmentName: u.attachmentName, attachmentPath: u.attachmentPath });
  }
  await zoho(b, responde ? `/messages/${responde.zid}` : "/messages", {
    metodo: "POST",
    datos: {
      ...(responde && { action: "reply" }),
      fromAddress: s.de,
      toAddress: lista(s.para),
      ...(s.cc.trim() && { ccAddress: lista(s.cc) }),
      ...(s.cco.trim() && { bccAddress: lista(s.cco) }),
      subject: s.asunto,
      content: armar({ cuerpo: s.cuerpo, diseno: s.diseno, boton: s.boton, enlace: s.enlace, firma: firma ? leerJson<DatosFirma | null>(firma.datos, null) : null, cita }),
      mailFormat: "html",
      ...(attachments.length && { attachments }),
    },
  });
}

const casa = globalThis as typeof globalThis & { __salidas?: boolean };

/** Saca lo que ya cumplió su hora, de a uno. */
export async function enviarPendientes(): Promise<void> {
  if (casa.__salidas) return;
  casa.__salidas = true;
  try {
    const db = await baseBandeja();
    for (;;) {
      const f = await db.get("SELECT id, buzon_id, para, asunto, recordar, mensaje_id, modo FROM salidas WHERE estado = 'cola' AND sale_en <= datetime('now') ORDER BY sale_en LIMIT 1");
      if (!f) break;
      // El cambio de estado es lo que lo aparta: dos procesos no pueden sacar el mismo.
      if (!(await db.run("UPDATE salidas SET estado = 'enviando', actualizado_en = datetime('now') WHERE id = ? AND estado = 'cola'", [f.id])).changes) continue;
      try {
        await sacar(f.id);
        await db.run("UPDATE salidas SET estado = 'enviado', enviado_en = datetime('now'), actualizado_en = datetime('now') WHERE id = ?", [f.id]);
        if (f.recordar) {
          const para = direcciones(f.para)[0].correo;
          await db.run("INSERT INTO seguimientos (buzon_id, para, asunto, dia) VALUES (?, ?, ?, date('now', '-5 hours', ?))", [f.buzon_id, para, f.asunto, `+${f.recordar} days`]);
        }
        if (f.mensaje_id && f.modo !== "nuevo") await cambiar([f.mensaje_id], { leido: true }).catch(() => {});
        setTimeout(() => void copiar(f.buzon_id, true), 4000);
      } catch (e) {
        if (e instanceof FalloZoho && e.clase === "freno") {
          await db.run("UPDATE salidas SET estado = 'cola', sale_en = datetime('now', '+5 minutes'), error = ? WHERE id = ?", [e.message, f.id]);
          continue;
        }
        if (!(e instanceof FalloZoho)) console.error("[bandeja] envío", f.id, e);
        const duda = e instanceof FalloZoho && e.clase === "red";
        await db.run("UPDATE salidas SET estado = 'error', error = ? WHERE id = ?", [duda ? "Se cortó la conexión mientras salía. Mira en Enviados si llegó antes de repetirlo." : dichoDe(e), f.id]);
      }
    }
  } finally {
    casa.__salidas = false;
  }
}
