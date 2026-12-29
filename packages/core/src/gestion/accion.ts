import { revalidatePath } from "next/cache";
import { SIN_PERMISO, conPermiso, type Persona } from "@voltac/core/permiso";

export interface Respuesta {
  error?: string;
  id?: number;
}

/** Comprueba quién llama, hace lo suyo y refresca. Si algo falla, lo dice con palabras. */
export async function comoPersona(ruta: string, trabajo: (quien: Persona) => Promise<Respuesta | void>): Promise<Respuesta> {
  try {
    const quien = await conPermiso(ruta);
    if (!quien) return { error: SIN_PERMISO };
    const r = (await trabajo(quien)) ?? {};
    if (!r.error) revalidatePath("/admin", "layout");
    return r;
  } catch (e) {
    console.error(`[${ruta}]`, e);
    return { error: "No se pudo guardar. Intenta de nuevo." };
  }
}
