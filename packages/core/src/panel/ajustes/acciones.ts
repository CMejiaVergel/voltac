"use server";

import { getDB } from "@voltac/core/db";
import { confirmarAccionSensible } from "@voltac/core/confirmar";
import { SIN_PERMISO, conPermiso } from "@voltac/core/permiso";

export interface Archivado {
  id: number;
  fullName: string;
  company: string | null;
  phone: string | null;
  email: string | null;
  stage: string;
  createdAt: string;
}

/** Los leads de la papelera. Pide la contraseña: son datos de personas que ya nadie está atendiendo. */
export async function verPapelera(clave: string): Promise<{ error: string } | { leads: Archivado[] }> {
  if (!(await conPermiso("/admin/configuracion"))) return { error: SIN_PERMISO };
  const confirmacion = await confirmarAccionSensible(clave, "ver_papelera");
  if (!confirmacion.ok) return { error: confirmacion.error };
  const db = await getDB();
  return { leads: await db.all("SELECT id, fullName, company, phone, email, stage, createdAt FROM quotes WHERE isDeleted = 1 ORDER BY id DESC") };
}
