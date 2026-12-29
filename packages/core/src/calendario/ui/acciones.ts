"use server";

import { revalidatePath } from "next/cache";
import { actualizarActividad, borrarActividad, crearActividad } from "@voltac/core/contenido";
import type { ActividadNueva } from "@voltac/core/contenido/types";
import { diasHasta, esDia, verDia } from "@voltac/core/fechas";
import { actualizarCompromiso, actualizarReunion, crearReunion, reunionPorId } from "@voltac/core/meetings";
import { SIN_PERMISO, conPermiso, type Persona } from "@voltac/core/permiso";
import { anotarEnLead } from "@voltac/core/prospectos";
import { puedeAcceder } from "@voltac/core/roles";
import { correoDelPanel } from "@voltac/core/panel/correo";
import { currentVertical } from "@voltac/core/vertical";
import { ORIGENES, TIPOS_RECORDATORIO, type Cita, type Origen } from "@voltac/core/calendario/comun";
import { citasEntre } from "@voltac/core/calendario/leer";
import { baseGestion } from "@voltac/core/gestion/base";
import { marcarTarea, ponerTicket } from "@voltac/core/gestion/proyectos";

type Respuesta = { error?: string };
const HORA = /^\d{2}:\d{2}$/;
const YA_NO: Respuesta = { error: "Eso ya no existe. Actualiza la página." };

/** Qué módulo es dueño de cada clase de cita: ahí se decide si la persona puede tocarla. */
const DUENO: Record<string, Origen> = { reunion: "reuniones", compromiso: "reuniones", lead: "clientes", empresa: "clientes", tarea: "proyectos", ticket: "proyectos", material: "proyectos", tramite: "proyectos", contable: "contabilidad", recordatorio: "recordatorios", seguimiento: "correo", programado: "correo" };

async function conCita(clave: string, trabajo: (clase: string, id: number, quien: Persona) => Promise<Respuesta | void>): Promise<Respuesta> {
  const [clase, numero] = clave.split(":");
  const id = Number(numero);
  const quien = await conPermiso("/admin/calendario");
  if (!quien || !DUENO[clase] || !puedeAcceder(quien.rol, ORIGENES[DUENO[clase]].ruta)) return { error: SIN_PERMISO };
  if (!Number.isInteger(id)) return YA_NO;
  try {
    const r = (await trabajo(clase, id, quien)) ?? {};
    revalidatePath("/admin", "layout");
    return r;
  } catch (e) {
    console.error("[calendario]", e);
    return { error: "No se pudo guardar. Intenta de nuevo." };
  }
}

export async function leerCitas(desde: string, hasta: string): Promise<{ citas?: Cita[]; error?: string }> {
  const quien = await conPermiso("/admin/calendario");
  if (!quien) return { error: SIN_PERMISO };
  if (!esDia(desde) || !esDia(hasta) || diasHasta(hasta) - diasHasta(desde) > 62 || hasta < desde) return { error: "Esas fechas no son válidas." };
  try {
    return { citas: await citasEntre(desde, hasta, quien.rol, quien.usuario) };
  } catch (e) {
    console.error("[calendario]", e);
    return { error: "No se pudo cargar el calendario." };
  }
}

/** Le cambia la fecha en el módulo de donde viene. */
export async function moverCita(clave: string, dia: string, hora: string | null): Promise<Respuesta> {
  if (!esDia(dia) || (hora && !HORA.test(hora))) return { error: "Esa fecha no es válida." };
  return conCita(clave, async (clase, id, quien) => {
    const db = await baseGestion();
    const hubo = (r: { changes?: number }) => (r.changes ? undefined : YA_NO);
    switch (clase) {
      case "reunion": {
        const r = await reunionPorId(id);
        if (!r) return YA_NO;
        const x = await actualizarReunion(id, { inicia_en: `${dia}T${hora || r.inicia_en.slice(11, 16)}` });
        return x.ok ? undefined : { error: x.error };
      }
      case "compromiso": {
        const x = await actualizarCompromiso(id, { fecha: dia }, quien.usuario);
        return x.ok ? undefined : { error: x.error };
      }
      case "lead": {
        const r = await db.run("UPDATE quotes SET followUpDate = ? WHERE id = ?", [dia, id]);
        if (r.changes) await anotarEnLead(id, `Seguimiento: ${verDia(dia)}.`, quien.nombre);
        return hubo(r);
      }
      case "empresa":
        return hubo(await db.run("UPDATE empresas SET siguiente_en = ? WHERE id = ?", [dia, id]));
      case "tarea":
        // Si ya había empezado después de la fecha nueva, empieza ese mismo día.
        return hubo(await db.run("UPDATE gestion_tareas SET termina = ?, inicia = CASE WHEN inicia > ? THEN ? ELSE inicia END WHERE id = ?", [dia, dia, dia, id]));
      case "ticket":
        return hubo(await db.run("UPDATE tickets SET limite = ? WHERE id = ?", [dia, id]));
      case "material":
        return hubo(await db.run("UPDATE fv_materiales SET llega = ? WHERE id = ?", [dia, id]));
      case "tramite":
        return hubo(await db.run("UPDATE fv_tramites SET limite = ? WHERE id = ?", [dia, id]));
      case "contable":
        return hubo(await db.run("UPDATE acc_calendar_events SET date = ?, time = COALESCE(?, time) WHERE id = ?", [dia, hora, id]));
      case "recordatorio": {
        const a = await db.get("SELECT inicia_en FROM cont.actividades WHERE id = ?", [id]);
        if (!a) return YA_NO;
        const x = await actualizarActividad(id, { inicia_en: `${dia}T${hora || a.inicia_en.slice(11, 16)}`, ...(hora ? { todo_el_dia: false } : {}) });
        return x.ok ? undefined : { error: x.error };
      }
      default:
        return correoDelPanel()?.mover(clase, id, dia, hora, quien) ?? YA_NO;
    }
  });
}

/** Hecha o pendiente otra vez, según lo que signifique en su módulo. */
export async function marcarCita(clave: string, hecha: boolean): Promise<Respuesta> {
  return conCita(clave, async (clase, id, quien) => {
    const db = await baseGestion();
    switch (clase) {
      case "compromiso": {
        const x = await actualizarCompromiso(id, { hecho: hecha }, quien.usuario);
        return x.ok ? undefined : { error: x.error };
      }
      case "lead":
        await db.run("UPDATE quotes SET followUpDate = NULL WHERE id = ?", [id]);
        await anotarEnLead(id, "Seguimiento hecho.", quien.nombre);
        return;
      case "empresa":
        await db.run("UPDATE empresas SET siguiente = '', siguiente_en = NULL WHERE id = ?", [id]);
        return;
      case "tarea":
        return marcarTarea(id, hecha ? "hecha" : "por_hacer", quien.nombre);
      case "material":
      case "tramite": {
        const { guardarMaterial, guardarTramite } = await import("@voltac/core/gestion/solar/datos");
        const suyo = await db.get(`SELECT gestion_id FROM ${clase === "material" ? "fv_materiales" : "fv_tramites"} WHERE id = ?`, [id]);
        if (!suyo) return YA_NO;
        return clase === "material" ? guardarMaterial(suyo.gestion_id, id, { estado: hecha ? "recibido" : "pedido" }, quien.nombre) : guardarTramite(suyo.gestion_id, id, { estado: hecha ? "aprobado" : "radicado" }, quien.nombre);
      }
      case "ticket":
        return ponerTicket(id, { estado: hecha ? "resuelto" : "en_curso" }, quien.nombre);
      case "recordatorio": {
        const x = await actualizarActividad(id, { estado: hecha ? "hecha" : "planificada" });
        return x.ok ? undefined : { error: x.error };
      }
      case "seguimiento":
        return correoDelPanel()?.cerrar(clase, id, quien) ?? YA_NO;
      default:
        return YA_NO;
    }
  });
}

/** Si el asistente de reuniones entra o no a una llamada. */
export async function responderReunion(clave: string, entra: boolean): Promise<Respuesta> {
  return conCita(clave, async (clase, id) => {
    if (clase !== "reunion") return YA_NO;
    const x = await actualizarReunion(id, { asistir: entra });
    return x.ok ? undefined : { error: x.error };
  });
}

export async function borrarCita(clave: string): Promise<Respuesta> {
  return conCita(clave, async (clase, id) => {
    if (clase === "recordatorio") return (await borrarActividad(id)) === undefined ? YA_NO : undefined;
    if (clase === "contable") {
      const db = await baseGestion();
      return (await db.run("DELETE FROM acc_calendar_events WHERE id = ?", [id])).changes ? undefined : YA_NO;
    }
    return YA_NO;
  });
}

export interface DatosRecordatorio {
  titulo: string;
  tipo: string;
  dia: string;
  hora: string;
  minutos: number;
  dias: number;
  notas: string;
}

export async function guardarRecordatorio(id: number | null, d: DatosRecordatorio): Promise<Respuesta> {
  const quien = await conPermiso("/admin/calendario");
  if (!quien) return { error: SIN_PERMISO };
  if (!d.titulo?.trim()) return { error: "Escribe el título." };
  if (!esDia(d.dia) || (d.hora && !HORA.test(d.hora))) return { error: "Esa fecha no es válida." };
  if (!(d.tipo in TIPOS_RECORDATORIO)) return { error: "Elige qué es." };
  const campana = d.tipo === "campana";
  const datos: Partial<ActividadNueva> = {
    titulo: d.titulo,
    tipo: d.tipo as ActividadNueva["tipo"],
    inicia_en: `${d.dia}T${d.hora || "09:00"}`,
    todo_el_dia: campana || !d.hora,
    duracion_min: campana ? Math.max(1, Number(d.dias) || 1) * 1440 : Number(d.minutos) || 30,
    notas: d.notas,
  };
  const r = id ? await actualizarActividad(id, datos) : await crearActividad({ ...datos, marca: currentVertical() === "energy" ? "energy" : "systems" }, quien.usuario);
  if (!r.ok) return { error: r.error };
  revalidatePath("/admin", "layout");
  return {};
}

export async function agendarReunion(d: { titulo: string; enlace: string; dia: string; hora: string; minutos: number; contexto: string }): Promise<Respuesta> {
  const quien = await conPermiso("/admin/meetings");
  if (!quien) return { error: SIN_PERMISO };
  if (!d.titulo?.trim()) return { error: "Escribe el título." };
  if (!esDia(d.dia) || !HORA.test(d.hora)) return { error: "Falta la fecha o la hora." };
  const r = await crearReunion({ titulo: d.titulo, enlace: d.enlace, inicia_en: `${d.dia}T${d.hora}`, duracion_min: d.minutos, contexto_previo: d.contexto });
  if (!r.ok) return { error: r.error };
  revalidatePath("/admin", "layout");
  return {};
}
