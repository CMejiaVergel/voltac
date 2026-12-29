"use server";

import { redirect } from "next/navigation";
import { confirmarAccionSensible } from "@voltac/core/confirmar";
import { conPermiso } from "@voltac/core/permiso";
import { comoPersona, type Respuesta } from "@voltac/core/gestion/accion";
import * as p from "@voltac/core/gestion/proyectos";

const RUTA = "/admin/gestion";

export const crearProyecto = async (d: p.DatosProyecto, plantilla: boolean): Promise<Respuesta> => comoPersona(RUTA, (q) => p.crearProyecto(d, q.nombre, plantilla));
export const guardarProyecto = async (id: number, d: p.DatosProyecto): Promise<Respuesta> => comoPersona(RUTA, (q) => p.guardarProyecto(id, d, q.nombre));
export const correrCronograma = async (id: number, dias: number, desde: string | null): Promise<Respuesta> => comoPersona(RUTA, (q) => p.correrCronograma(id, dias, desde, q.nombre));
export async function borrarProyecto(id: number, clave: string): Promise<Respuesta> {
  const r = await comoPersona(RUTA, async () => {
    const mal = await confirmarAccionSensible(clave, "proyecto_borrado", `#${id}`);
    if (!mal.ok) return { error: mal.error };
    return p.borrarProyecto(id);
  });
  if (r.error) return r;
  redirect(RUTA);
}
export const anotarProyecto = async (id: number, texto: string): Promise<Respuesta> => comoPersona(RUTA, async (q) => (texto.trim() ? p.anotarProyecto(id, texto.trim().slice(0, 4000), q.nombre, false) : { error: "Escribe la nota." }));
export const guardarTarea = async (gestion: number, id: number | null, d: p.DatosTarea): Promise<Respuesta> => comoPersona(RUTA, (q) => p.guardarTarea(gestion, id, d, q.nombre));
export const marcarTarea = async (id: number, estado: string): Promise<Respuesta> => comoPersona(RUTA, (q) => p.marcarTarea(id, estado, q.nombre));
export const borrarTarea = async (id: number): Promise<Respuesta> => comoPersona(RUTA, () => p.borrarTarea(id));
export const guardarUsuario = async (gestion: number, d: Parameters<typeof p.guardarUsuario>[1]): Promise<Respuesta> => comoPersona(RUTA, () => p.guardarUsuario(gestion, d));
export const borrarUsuario = async (id: number): Promise<Respuesta> => comoPersona(RUTA, () => p.borrarUsuario(id));
export const crearTicket = async (d: p.DatosTicket): Promise<Respuesta> => comoPersona(RUTA, (q) => p.crearTicket(d, q.nombre));
export const ponerTicket = async (id: number, d: p.DatosTicket): Promise<Respuesta> => comoPersona(RUTA, (q) => p.ponerTicket(id, d, q.nombre));
export const anotarTicket = async (id: number, texto: string): Promise<Respuesta> => comoPersona(RUTA, async (q) => (texto.trim() ? p.anotarTicket(id, texto.trim().slice(0, 4000), q.nombre, false) : { error: "Escribe la nota." }));
export const borrarTicket = async (id: number): Promise<Respuesta> => comoPersona(RUTA, () => p.borrarTicket(id));

export async function leerTicket(id: number) {
  return (await conPermiso(RUTA)) ? p.leerTicket(id) : null;
}
