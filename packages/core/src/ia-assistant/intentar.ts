import { SIN_PERMISO, conPermiso } from "../permiso";
import { asistenteDisponible } from "./cliente";

export interface Resultado<T> {
  ok: boolean;
  error?: string;
  datos?: T;
}

/** Lo que decide cómo se comporta el asistente es solo del propietario; atender, de quien atiende. */
export const CONFIGURAR = "/admin/ia-assistant/configuracion";

/**
 * Por aquí pasa todo lo que el panel le pide al asistente: primero se mira si quien llama puede,
 * después si hay asistente, y un fallo vuelve como texto en vez de dejar un botón colgado.
 */
export async function intentar<T>(fn: () => Promise<T>, ruta = "/admin/ia-assistant"): Promise<Resultado<T>> {
  if (!(await conPermiso(ruta))) return { ok: false, error: SIN_PERMISO };
  if (!asistenteDisponible()) {
    return { ok: false, error: "Esta línea todavía no tiene asistente de WhatsApp configurado." };
  }
  try {
    return { ok: true, datos: await fn() };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Falló la operación." };
  }
}
