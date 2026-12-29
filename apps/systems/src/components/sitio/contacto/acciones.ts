"use server";

import { revalidatePath } from "next/cache";
import { getDB } from "@/lib/db";

/** Lo más largo que se acepta en cada campo. */
const LARGO = { fullName: 120, company: 160, email: 160, phone: 40, projectType: 300, requirement: 5000 };

/**
 * Recibe lo que alguien escribe en la página y lo deja como lead nuevo.
 *
 * Es la única puerta abierta del panel: cualquiera la puede invocar y mandarle lo que quiera.
 * Por eso solo recibe los campos del formulario; la etapa, la prioridad y el origen los pone
 * ella. Antes los formularios usaban la misma acción que el panel, que los aceptaba todos.
 */
export async function recibirMensaje(datos: Partial<Record<keyof typeof LARGO, unknown>>): Promise<{ ok: boolean }> {
  const de = (campo: keyof typeof LARGO) => String(datos?.[campo] ?? "").trim().slice(0, LARGO[campo]);
  if (!de("fullName") || (!de("phone") && !de("email"))) return { ok: false };
  try {
    const db = await getDB();
    await db.run(
      `INSERT INTO quotes (fullName, company, email, phone, projectType, requirement, budget, stage, status, priority, source)
       VALUES (?, ?, ?, ?, ?, ?, 'por-definir', 'Nuevo Prospecto', 'Pendiente de contacto', 'Media', 'Web')`,
      [de("fullName"), de("company") || null, de("email"), de("phone") || null, de("projectType") || "Aún no lo sé", de("requirement") || null],
    );
    revalidatePath("/admin/leads");
    return { ok: true };
  } catch (error) {
    console.error(error);
    return { ok: false };
  }
}
