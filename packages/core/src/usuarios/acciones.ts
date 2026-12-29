"use server";

import { SIN_PERMISO } from "../permiso";
import { renovarSesion, sesionActual } from "../sesion";
import { currentVertical } from "../vertical";
import { auditar, cambiarPassword, confirmarPassword, listarUsuarios } from "./index";

/** Cada quien cambia la suya. Antes solo podía el propietario, que terminaba sabiéndose las de todos. */
export async function cambiarMiClave(actual: string, nueva: string): Promise<{ error?: string }> {
  const sesion = await sesionActual();
  if (!sesion) return { error: SIN_PERMISO };
  if (String(nueva).length < 10) return { error: "La nueva debe tener al menos 10 caracteres." };
  if (!(await confirmarPassword(sesion.sub, String(actual)))) return { error: "Tu contraseña actual no es esa." };
  if (actual === nueva) return { error: "La nueva tiene que ser distinta de la actual." };

  const cuenta = (await listarUsuarios()).find((u) => u.usuario.toLowerCase() === sesion.sub.toLowerCase());
  if (!cuenta || !(await cambiarPassword(cuenta.id, String(nueva)))) return { error: "No se pudo cambiar. Intenta de nuevo." };
  await renovarSesion(sesion);
  await auditar({ usuario: sesion.sub, rol: sesion.rol, vertical: currentVertical(), accion: "password_cambiada" });
  return {};
}
