"use server";

import {
  escribirAjustes,
  restaurarAjustes,
  traerAjustes,
  verPrompt,
  type Ajustes,
  type AjustesCompletos,
} from "./cliente";
import { CONFIGURAR, intentar, type Resultado } from "./intentar";

/** Puente delgado hacia el asistente. La validación de rangos vive allá. */

export async function cargarConfiguracion(): Promise<Resultado<AjustesCompletos>> {
  return intentar(() => traerAjustes(), CONFIGURAR);
}

export async function guardarConfiguracion(
  patch: Partial<Ajustes>,
): Promise<Resultado<{ ajustes: Ajustes }>> {
  return intentar(() => escribirAjustes(patch), CONFIGURAR);
}

export async function volverAValoresDeOrigen(): Promise<Resultado<{ ajustes: Ajustes }>> {
  return intentar(() => restaurarAjustes(), CONFIGURAR);
}

export async function cargarPrompt(): Promise<
  Resultado<{ prompt: string; herramientas: string[]; caracteres: number }>
> {
  return intentar(() => verPrompt(), CONFIGURAR);
}
