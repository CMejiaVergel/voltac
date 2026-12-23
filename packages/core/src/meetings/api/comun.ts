import { NextResponse } from "next/server";
import { sesionActual } from "../../sesion";

/**
 * El proxy ya limita `/api/meetings` al propietario. Se comprueba otra vez aquí
 * porque lo que hay detrás son conversaciones enteras con clientes.
 */
export async function conSesion(fn: (usuario: string) => Promise<Response>): Promise<Response> {
  const sesion = await sesionActual();
  if (!sesion || sesion.rol !== "propietario") return fallo("Sin permiso", 403);
  try {
    return await fn(sesion.sub);
  } catch (err) {
    console.error("[meetings]", err);
    return fallo("No se pudo completar la operación.", 500);
  }
}

export const bien = (datos: object = {}) => NextResponse.json({ success: true, ...datos });
export const fallo = (error: string, status = 400) => NextResponse.json({ success: false, error }, { status });

export type ConId = { params: Promise<{ id: string }> };
