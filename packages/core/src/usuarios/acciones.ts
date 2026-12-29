"use server";

import { SIN_PERMISO } from "../permiso";
import { renovarSesion, sesionActual } from "../sesion";
import { currentVertical } from "../vertical";
import qrcode from "qrcode-generator";
import { activarDoble, comprobarDoble, nuevoSecreto, quitarDoble, tieneDoble } from "./doble";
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

/* ── Verificación en dos pasos ────────────────────────────────────────── */

export async function verMiDoble(): Promise<{ activa?: boolean; error?: string }> {
  const sesion = await sesionActual();
  return sesion ? { activa: await tieneDoble(sesion.sub) } : { error: SIN_PERMISO };
}
/** Con la contraseña, entrega el dibujo para el celular. Todavía no activa nada. */
export async function prepararMiDoble(clave: string): Promise<{ secreto?: string; enlace?: string; dibujo?: string; error?: string }> {
  const sesion = await sesionActual();
  if (!sesion) return { error: SIN_PERMISO };
  if (!(await confirmarPassword(sesion.sub, String(clave)))) return { error: "Esa no es tu contraseña." };
  const secreto = nuevoSecreto();
  const enlace = `otpauth://totp/${encodeURIComponent(`Voltac:${sesion.sub}`)}?secret=${secreto}&issuer=Voltac`;
  const qr = qrcode(0, "M");
  qr.addData(enlace);
  qr.make();
  const n = qr.getModuleCount();
  let trazo = "";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) trazo += `M${x} ${y}h1v1h-1z`;
  return { secreto, enlace, dibujo: `${n}|${trazo}` };
}
export async function activarMiDoble(clave: string, secreto: string, codigo: string): Promise<{ respaldo?: string[]; error?: string }> {
  const sesion = await sesionActual();
  if (!sesion) return { error: SIN_PERMISO };
  if (!(await confirmarPassword(sesion.sub, String(clave)))) return { error: "Esa no es tu contraseña." };
  const respaldo = await activarDoble(sesion.sub, String(secreto), String(codigo));
  if (!respaldo) return { error: "Ese código no es. Espera a que cambie en el celular y escribe el nuevo." };
  // Este aparato acaba de demostrar que tiene el código; los demás vuelven a entrar.
  await renovarSesion(sesion, true);
  await auditar({ usuario: sesion.sub, rol: sesion.rol, vertical: currentVertical(), accion: "doble_paso_activado" });
  return { respaldo };
}
export async function quitarMiDoble(clave: string, codigo: string): Promise<{ error?: string }> {
  const sesion = await sesionActual();
  if (!sesion) return { error: SIN_PERMISO };
  if (!(await confirmarPassword(sesion.sub, String(clave)))) return { error: "Esa no es tu contraseña." };
  if ((await comprobarDoble(sesion.sub, String(codigo))) !== "bien") return { error: "Ese código no es, o ya se usó. Espera el siguiente." };
  await quitarDoble(sesion.sub);
  await auditar({ usuario: sesion.sub, rol: sesion.rol, vertical: currentVertical(), accion: "doble_paso_quitado" });
  return {};
}
