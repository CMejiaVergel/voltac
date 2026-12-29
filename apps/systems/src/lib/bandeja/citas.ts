import { esDia, verDia } from "@voltac/core/fechas";
import type { Persona } from "@voltac/core/permiso";
import type { Rol } from "@voltac/core/roles";
import type { Aviso } from "@/lib/avisos/comun";
import type { Cita } from "@/lib/calendario/comun";
import { aUniversal } from "@/lib/correos/base";
import { baseBandeja, leerJson, misBuzones } from "./base";
import type { ReunionDelCorreo } from "./comun";

const suyosDe = async (usuario: string, rol: Rol) => (await misBuzones({ usuario, rol })).map((b) => b.id).join(",") || "0";
/** Hora universal, como la guarda SQLite, a la de Colombia. */
const local = (en: string) => new Date(Date.parse(`${en.replace(" ", "T")}Z`) - 5 * 3_600_000).toISOString();

/** Lo del correo que tiene fecha: lo que se programó para salir y lo que hay que retomar. */
export async function citasDelCorreo(desde: string, hasta: string, usuario: string, rol: Rol): Promise<Cita[]> {
  const db = await baseBandeja();
  const suyos = await suyosDe(usuario, rol);
  const [salidas, seguimientos] = await Promise.all([
    db.all(`SELECT id, para, asunto, sale_en FROM salidas WHERE estado = 'cola' AND buzon_id IN (${suyos}) AND sale_en > datetime('now', '+1 minute')`),
    db.all(`SELECT * FROM seguimientos WHERE buzon_id IN (${suyos}) AND dia BETWEEN ? AND ?`, [desde, hasta]),
  ]);
  return [
    ...salidas.map((s): Cita => {
      const cuando = local(s.sale_en);
      return { clave: `programado:${s.id}`, origen: "correo", que: "Correo programado", titulo: s.asunto || "Sin asunto", detalle: `Para ${s.para}`, dia: cuando.slice(0, 10), hasta: cuando.slice(0, 10), hora: cuando.slice(11, 16), minutos: 15, cerrada: false, href: "/admin/bandeja?ver=programados", puede: { mover: true } };
    }).filter((c) => c.dia >= desde && c.dia <= hasta),
    ...seguimientos.map((s): Cita => ({ clave: `seguimiento:${s.id}`, origen: "correo", que: "Sin respuesta", titulo: s.asunto || "Sin asunto", detalle: `${s.para} no ha contestado`, dia: s.dia, hasta: s.dia, hora: null, minutos: 0, cerrada: !!s.cerrado_en, href: `/admin/bandeja?busca=${encodeURIComponent(s.para)}&ver=todo`, puede: { mover: true, hecha: true } })),
  ];
}

const mio = async (tabla: "salidas" | "seguimientos", id: number, quien: Persona) => (await baseBandeja()).get(`SELECT * FROM ${tabla} WHERE id = ? AND buzon_id IN (${await suyosDe(quien.usuario, quien.rol)})`, [id]);

export async function moverCitaCorreo(clase: string, id: number, dia: string, hora: string | null, quien: Persona): Promise<{ error?: string } | undefined> {
  if (!esDia(dia)) return { error: "Esa fecha no es válida." };
  const db = await baseBandeja();
  const f = await mio(clase === "programado" ? "salidas" : "seguimientos", id, quien);
  if (!f) return { error: "Eso ya no existe. Actualiza la página." };
  if (clase === "seguimiento") return void (await db.run("UPDATE seguimientos SET dia = ?, cerrado_en = NULL WHERE id = ?", [dia, id]));
  const sale = aUniversal(`${dia}T${hora ?? local(f.sale_en).slice(11, 16)}`);
  if (!sale || Date.parse(`${sale.replace(" ", "T")}Z`) < Date.now()) return { error: "Esa hora ya pasó." };
  return (await db.run("UPDATE salidas SET sale_en = ? WHERE id = ? AND estado = 'cola'", [sale, id])).changes ? undefined : { error: "Ese correo ya salió." };
}

export async function cerrarCitaCorreo(clase: string, id: number, quien: Persona): Promise<{ error?: string } | undefined> {
  if (clase !== "seguimiento" || !(await mio("seguimientos", id, quien))) return { error: "Eso ya no existe. Actualiza la página." };
  await (await baseBandeja()).run("UPDATE seguimientos SET cerrado_en = CASE WHEN cerrado_en IS NULL THEN datetime('now') END WHERE id = ?", [id]);
}

export async function avisosDelCorreo(usuario: string, rol: Rol): Promise<Omit<Aviso, "visto">[]> {
  const db = await baseBandeja();
  const buzones = await misBuzones({ usuario, rol });
  if (!buzones.length) return [];
  const suyos = buzones.map((b) => b.id).join(",");
  const seccion = "/admin/bandeja";
  const [nuevos, invitaciones, fallos] = await Promise.all([
    db.all(`SELECT id, de_nombre, de, asunto, MAX(en) en FROM cartas WHERE leido = 0 AND carpeta = 'entrada' AND buzon_id IN (${suyos}) AND en > datetime('now', '-7 days') GROUP BY hilo ORDER BY en DESC LIMIT 15`),
    db.all(`SELECT id, reunion FROM cartas WHERE reunion LIKE '%"preguntar"%' AND carpeta = 'entrada' AND buzon_id IN (${suyos}) AND en > datetime('now', '-30 days')`),
    db.all(`SELECT id, asunto, error, actualizado_en FROM salidas WHERE estado = 'error' AND buzon_id IN (${suyos})`),
  ]);
  const ahora = local(new Date().toISOString().slice(0, 19)).slice(0, 16);
  return [
    ...buzones.filter((b) => b.problema).map((b) => ({ clave: `buzon:${b.id}:${b.problema}`, seccion, titulo: `${b.direccion} no se está actualizando`, detalle: b.problema, href: "/admin/bandeja/ajustes" })),
    ...fallos.map((f) => ({ clave: `salida:${f.id}:${f.actualizado_en}`, seccion, titulo: `No salió: ${f.asunto || "sin asunto"}`, detalle: f.error, href: "/admin/bandeja?ver=programados" })),
    ...invitaciones.flatMap((f) => {
      const r = leerJson<ReunionDelCorreo | null>(f.reunion, null);
      if (!r || (r.dia && `${r.dia}T${r.hora}` < ahora)) return [];
      return [{ clave: `invita:${f.id}`, seccion: "/admin/meetings", titulo: `¿Entra el asistente a «${r.titulo}»?`, detalle: r.dia ? `${verDia(r.dia, { weekday: "long", day: "numeric", month: "long" })}, ${r.hora}` : "Llegó por correo, sin fecha.", href: `/admin/bandeja?abrir=${f.id}` }];
    }),
    // Más de cinco avisos de correo taparían lo demás de la campana.
    ...(nuevos.length > 5 ? [{ clave: `correos:${nuevos[0].id}`, seccion, titulo: `${nuevos.length >= 15 ? "Más de 15" : nuevos.length} correos sin leer`, detalle: `El último, de ${nuevos[0].de_nombre || nuevos[0].de}`, href: "/admin/bandeja" }] : nuevos.map((m) => ({ clave: `correo:${m.id}`, seccion, titulo: m.de_nombre || m.de, detalle: m.asunto || "Sin asunto", href: `/admin/bandeja?abrir=${m.id}` }))),
  ];
}

export interface CorreoCorto {
  clave: string;
  asunto: string;
  de: string;
  en: string;
  leido: boolean;
}
export async function correosDeEmpresa(empresa: number, usuario: string, rol: Rol): Promise<CorreoCorto[]> {
  const filas = await (await baseBandeja()).all(`SELECT id, asunto, de_nombre, de, para, carpeta, MAX(en) en, SUM(leido = 0) = 0 leido FROM cartas WHERE empresa_id = ? AND carpeta IN ('entrada', 'enviados', 'archivo') AND buzon_id IN (${await suyosDe(usuario, rol)}) GROUP BY buzon_id, hilo ORDER BY en DESC LIMIT 6`, [empresa]);
  return filas.map((f) => ({ clave: String(f.id), asunto: f.asunto, de: f.carpeta === "enviados" ? `Para ${f.para}` : f.de_nombre || f.de, en: f.en, leido: !!f.leido }));
}
