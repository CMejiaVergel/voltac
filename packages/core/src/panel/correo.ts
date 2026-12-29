import type { Aviso } from "@voltac/core/avisos/comun";
import type { Cita } from "@voltac/core/calendario/comun";
import type { Persona } from "@voltac/core/permiso";
import type { Rol } from "@voltac/core/roles";

/**
 * Lo que el correo le aporta al calendario y a los avisos.
 *
 * Los buzones los maneja una sola aplicación: dos copiando y archivando el mismo Zoho se
 * pisarían. La que los tiene se anota aquí al arrancar; en la otra esto queda vacío y el
 * calendario y los avisos salen sin correo.
 */
export interface CorreoDelPanel {
  citas(desde: string, hasta: string, usuario: string, rol: Rol): Promise<Cita[]>;
  avisos(usuario: string, rol: Rol): Promise<Omit<Aviso, "visto">[]>;
  deEmpresa(empresa: number, usuario: string, rol: Rol): Promise<CorreoCorto[]>;
  mover(clase: string, id: number, dia: string, hora: string | null, quien: Persona): Promise<{ error?: string } | undefined>;
  cerrar(clase: string, id: number, quien: Persona): Promise<{ error?: string } | undefined>;
}

export interface CorreoCorto {
  clave: string;
  asunto: string;
  de: string;
  en: string;
  leido: boolean;
}

/* En `globalThis` porque Next empaqueta por separado lo que corre al arrancar y cada página:
   una variable del módulo existiría dos veces. */
const comun = globalThis as { voltacCorreo?: CorreoDelPanel };
export const ponerCorreo = (c: CorreoDelPanel) => void (comun.voltacCorreo = c);
export const correoDelPanel = () => comun.voltacCorreo;
