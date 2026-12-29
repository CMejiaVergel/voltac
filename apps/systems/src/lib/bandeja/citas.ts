import type { Aviso } from "@/lib/avisos/comun";
import type { Persona } from "@voltac/core/permiso";
import type { Rol } from "@voltac/core/roles";
import type { Cita } from "@/lib/calendario/comun";

/** Lo del correo que tiene fecha: lo que se programó para salir y lo que hay que retomar. */
export async function citasDelCorreo(_desde: string, _hasta: string, _usuario: string, _rol: Rol): Promise<Cita[]> {
  return [];
}
export async function moverCitaCorreo(_clase: string, _id: number, _dia: string, _hora: string | null, _quien: Persona): Promise<{ error?: string } | undefined> {
  return { error: "Eso ya no existe. Actualiza la página." };
}
export async function cerrarCitaCorreo(_clase: string, _id: number, _quien: Persona): Promise<{ error?: string } | undefined> {
  return { error: "Eso ya no existe. Actualiza la página." };
}
export async function avisosDelCorreo(_usuario: string, _rol: Rol): Promise<Omit<Aviso, "visto">[]> {
  return [];
}
export interface CorreoCorto {
  clave: string;
  asunto: string;
  de: string;
  en: string;
  leido: boolean;
}
export async function correosDeEmpresa(_empresa: number, _usuario: string, _rol: Rol): Promise<CorreoCorto[]> {
  return [];
}
