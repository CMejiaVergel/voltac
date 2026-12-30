"use server";

import { revalidatePath } from "next/cache";
import { SIN_PERMISO, conPermiso } from "@voltac/core/permiso";
import * as base from "@/lib/asistente/base";
import { leerJson } from "@/lib/bandeja/base";
import { escapar } from "@/lib/bandeja/comun";
import { enviar, guardarBorrador } from "@/lib/bandeja/enviar";
import { agendarReunion, guardarRecordatorio, moverCita } from "@voltac/core/calendario/ui/acciones";
import { crearCotizacion, crearFactura, crearMovimiento, ponerPropuesta, registrarPago } from "@voltac/core/accounting/documentos";
import { Aviso } from "@voltac/core/accounting/servidor";
import { CLIENTES, PROVEEDORES, crearTercero } from "@voltac/core/accounting/terceros";
import { crearTicket, guardarTarea } from "@voltac/core/gestion/ui/acciones";

const RUTA = "/admin/asistente";
type Respuesta = { error?: string; charla?: number; dicho?: string };

export async function preguntar(charla: number | null, pregunta: string, modelo: string, adjunto: number | null = null): Promise<Respuesta> {
  if (!(await conPermiso(RUTA))) return { error: SIN_PERMISO };
  return base.preguntar(charla, pregunta, modelo, adjunto);
}
export async function detener(turno: number): Promise<Respuesta> {
  if (!(await conPermiso(RUTA))) return { error: SIN_PERMISO };
  await (await base.baseAsistente()).run("UPDATE asi_turnos SET estado = 'detenido', llave = NULL WHERE id = ? AND estado IN ('cola', 'corriendo')", [turno]);
  return {};
}
export async function borrarCharla(id: number): Promise<Respuesta> {
  if (!(await conPermiso(RUTA))) return { error: SIN_PERMISO };
  await (await base.baseAsistente()).run("DELETE FROM asi_charlas WHERE id = ?", [id]);
  return {};
}

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Hace lo que se aprobó, con las mismas acciones de cada módulo: revisan los permisos y los datos otra vez. */
async function hacer(clase: string, d: any, usuario: string, soloBorrador: boolean): Promise<{ error?: string; dicho?: string }> {
  switch (clase) {
    case "correo": {
      const db = await base.baseAsistente();
      const b = await db.get("SELECT firma_id FROM buzones WHERE id = ?", [d.buzon_id]);
      const cuerpo = String(d.texto).trim().split(/\n{2,}/).map((p) => `<p>${escapar(p).replace(/\n/g, "<br>")}</p>`).join("");
      const s = await guardarBorrador(null, { buzon_id: d.buzon_id, para: d.para, cc: d.cc, asunto: d.asunto, cuerpo, firma_id: b?.firma_id ?? null, modo: d.responde_a ? "responder" : "nuevo", mensaje_id: d.responde_a, origen: "asistente" }, usuario);
      if (s.error || soloBorrador) return { error: s.error, dicho: "Quedó en Borradores." };
      const r = await enviar(s.id!, null);
      return r.error ? { error: r.error } : { dicho: "Va saliendo. Si te arrepientes ya, está en Correo › Por salir." };
    }
    case "recordatorio":
      return { ...(await guardarRecordatorio(null, { titulo: d.titulo, tipo: d.tipo, dia: d.dia, hora: d.hora, minutos: 30, dias: 1, notas: d.notas })), dicho: "Está en el calendario." };
    case "reunion":
      return { ...(await agendarReunion(d)), dicho: "Está en el calendario y el asistente entra a la llamada." };
    case "ticket": {
      const r = await crearTicket(d);
      return { error: r.error, dicho: `Ticket #${r.id} creado.` };
    }
    case "tarea": {
      const { gestion_id, ...t } = d;
      return { error: (await guardarTarea(gestion_id, null, t)).error, dicho: "Tarea creada en el proyecto." };
    }
    case "tercero": {
      const hechos = [];
      for (const lado of d.lados) hechos.push(await crearTercero(lado === "cliente" ? CLIENTES : PROVEEDORES, d.ficha));
      return { dicho: `${hechos[0].name} quedó en Clientes y proveedores.` };
    }
    case "cotizacion": {
      const client_id = d.documento.client_id ?? (await crearTercero(CLIENTES, d.crear)).id;
      const q = await crearCotizacion({ ...d.documento, client_id });
      return { dicho: `${q.number} quedó en borrador. Ábrela en Cotizaciones para revisarla y descargarla.` };
    }
    case "propuesta":
      return { dicho: `La propuesta quedó en ${await ponerPropuesta(d.cotizacion_id, d.propuesta)}. Ábrela en Cotizaciones para revisarla y descargarla.` };
    case "factura": {
      const third_party_id = d.documento.third_party_id ?? (await crearTercero(d.lado === "cliente" ? CLIENTES : PROVEEDORES, d.crear)).id;
      const f = await crearFactura({ ...d.documento, third_party_id });
      return { dicho: `${f.number} quedó ${d.lado === "cliente" ? "en borrador" : "por pagar"} en Facturación.` };
    }
    case "pago":
      await registrarPago(d.factura_id, d.documento);
      return { dicho: "Pago registrado. También quedó en Caja y bancos." };
    case "movimiento":
      await crearMovimiento(d.documento);
      return { dicho: "Quedó en Caja y bancos." };
    case "mover":
      return { ...(await moverCita(d.clave, d.dia, d.hora || null)), dicho: "Fecha cambiada." };
  }
  return { error: "No sé hacer eso." };
}

export async function resolver(id: number, que: "aprobar" | "borrador" | "rechazar"): Promise<Respuesta> {
  const quien = await conPermiso(RUTA);
  if (!quien) return { error: SIN_PERMISO };
  const db = await base.baseAsistente();
  const p = await db.get("SELECT * FROM asi_propuestas WHERE id = ?", [id]);
  if (!p) return { error: "Esa propuesta ya no está." };
  // El cambio de estado es el seguro: dos toques no la hacen dos veces.
  const r = await db.run("UPDATE asi_propuestas SET estado = ? WHERE id = ? AND estado IN ('pendiente', 'error')", [que === "rechazar" ? "rechazada" : "haciendo", id]);
  if (!r.changes) return { error: "Esa propuesta ya se resolvió." };
  if (que === "rechazar") return {};
  const x = await hacer(p.clase, leerJson(p.datos, {}), quien.usuario, que === "borrador").catch((e) => {
    if (e instanceof Aviso) return { error: e.message, dicho: undefined };
    console.error("[asistente]", e);
    return { error: "No se pudo hacer. Intenta de nuevo.", dicho: undefined };
  });
  await db.run("UPDATE asi_propuestas SET estado = ?, dicho = ? WHERE id = ?", [x.error ? "error" : "hecha", x.error ?? x.dicho ?? "", id]);
  revalidatePath("/admin", "layout");
  return x.error ? { error: x.error } : { dicho: x.dicho };
}
