"use server";

import * as gestion from "@voltac/core/gestion/clientes";
import { comoPersona, type Respuesta } from "@voltac/core/gestion/accion";
import type { PersonaEmpresa } from "@voltac/core/gestion/comun";

const RUTA = "/admin/clientes";

export const guardarEmpresa = async (id: number | null, d: gestion.DatosEmpresa): Promise<Respuesta> => comoPersona(RUTA, () => gestion.guardarEmpresa(id, d));
export const archivarEmpresa = async (id: number, si: boolean): Promise<Respuesta> => comoPersona(RUTA, () => gestion.archivarEmpresa(id, si));
export const guardarPersona = async (empresa: number, d: Partial<PersonaEmpresa>): Promise<Respuesta> => comoPersona(RUTA, () => gestion.guardarPersona(empresa, d));
export const borrarPersona = async (id: number): Promise<Respuesta> => comoPersona(RUTA, () => gestion.borrarPersona(id));
export const ponerLead = async (lead: number, empresa: number | null): Promise<Respuesta> => comoPersona(RUTA, () => gestion.ponerLead(lead, empresa));
export const empresaDelLead = async (lead: number): Promise<Respuesta> => comoPersona(RUTA, () => gestion.empresaDelLead(lead));
export const abrirContable = async (id: number): Promise<Respuesta> => comoPersona("/admin/accounting/cotizaciones", () => gestion.abrirContable(id));
