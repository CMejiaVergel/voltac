import { alcanzaMarca, puedeAcceder, type Rol } from "./roles";
import { getDB } from "./db";
import { sesionActual } from "./sesion";
import { estadoDeCuenta, sigueVigente } from "./usuarios";
import { currentVertical } from "./vertical";

export interface Persona {
  usuario: string;
  nombre: string;
  rol: Rol;
}

/**
 * Quién llama a una acción de servidor, si le corresponde; `null` si no.
 *
 * El portero cuida las páginas, no las acciones: una acción se puede invocar con un POST a
 * cualquier dirección del sitio, también a la portada pública, que no pide sesión. Por eso cada
 * una comprueba aquí lo mismo que comprobaría la página donde está su botón.
 */
export async function conPermiso(ruta: string): Promise<Persona | null> {
  const sesion = await sesionActual();
  if (!sesion) return null;
  const cuenta = await estadoDeCuenta(sesion.sub);
  if (!sigueVigente(sesion, cuenta)) return null;
  if (!alcanzaMarca(cuenta.marca, currentVertical()) || !puedeAcceder(cuenta.rol, ruta)) return null;
  const fila = await (await getDB()).get("SELECT nombre FROM sys.usuarios WHERE usuario = ?", [sesion.sub]);
  return { usuario: sesion.sub, nombre: fila?.nombre || sesion.sub, rol: cuenta.rol };
}

/** Lo que se le dice a quien ya no puede. */
export const SIN_PERMISO = "Tu sesión se cerró o no tienes permiso. Vuelve a entrar.";
