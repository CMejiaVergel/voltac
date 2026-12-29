"use server";

import { conPermiso } from "@voltac/core/permiso";
import { puedeAcceder } from "@voltac/core/roles";
import { comoPersona, type Respuesta } from "../accion";
import type { DatosProyecto } from "../proyectos";
import * as s from "./datos";

const RUTA = "/admin/gestion";

export const crearSolar = async (d: DatosProyecto & { lead_id?: number | null; estudio_id?: number | null }, plantilla: boolean): Promise<Respuesta> => comoPersona(RUTA, (q) => s.crearSolar(d, q.nombre, plantilla));
export const guardarFicha = async (id: number, d: s.DatosFicha): Promise<Respuesta> => comoPersona(RUTA, (q) => s.guardarFicha(id, d, q.nombre));
export const guardarMaterial = async (gestion: number, id: number | null, d: s.DatosMaterial): Promise<Respuesta> => comoPersona(RUTA, (q) => s.guardarMaterial(gestion, id, d, q.nombre));
export const borrarMaterial = async (id: number): Promise<Respuesta> => comoPersona(RUTA, () => s.borrarMaterial(id));
export const guardarTramite = async (gestion: number, id: number | null, d: s.DatosTramite): Promise<Respuesta> => comoPersona(RUTA, (q) => s.guardarTramite(gestion, id, d, q.nombre));
export const borrarTramite = async (id: number): Promise<Respuesta> => comoPersona(RUTA, () => s.borrarTramite(id));

/** Escribe en Contabilidad: además de los proyectos, hay que alcanzar las cotizaciones. */
export const cotizar = async (id: number, detallada: boolean): Promise<Respuesta> =>
  comoPersona(RUTA, async (q) => (puedeAcceder(q.rol, "/admin/accounting/cotizaciones") ? s.cotizar(id, detallada, q.nombre) : { error: "Tu cuenta no puede hacer cotizaciones." }));

export async function opciones() {
  return (await conPermiso(RUTA)) ? s.opciones() : { estudios: [], leads: [] };
}
