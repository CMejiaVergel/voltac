import { proponer } from "./base";

/** Las piezas con las que se escribe una herramienta del asistente. */
/* eslint-disable @typescript-eslint/no-explicit-any */
export type Dato = { type: string; description?: string; enum?: string[]; items?: Dato; properties?: Record<string, Dato>; required?: string[] };
export interface Herramienta {
  /** Lo que ve la persona mientras trabaja. */
  dice: string;
  que: string;
  pide: Record<string, Dato>;
  obliga?: string[];
  hacer: (d: any, turno: number) => Promise<unknown>;
}
/* eslint-enable @typescript-eslint/no-explicit-any */
export const t = (description: string, enumerado?: string[]): Dato => ({ type: "string", description, ...(enumerado && { enum: enumerado }) });
export const n = (description: string): Dato => ({ type: "integer", description });
export const si = (description: string): Dato => ({ type: "boolean", description });
export const cifra = (description: string): Dato => ({ type: "number", description });
export const lista = (description: string, properties: Record<string, Dato>, required: string[]): Dato => ({ type: "array", description, items: { type: "object", properties, required } });
export const DIA = "AAAA-MM-DD";
export class NoSePuede extends Error {}
export const exige = (si: unknown, texto: string) => {
  if (!si) throw new NoSePuede(texto);
};
export const listo = async (turno: number, clase: string, datos: object, extra: object = {}) => ({ propuesta: await proponer(turno, clase, datos), aviso: "Quedó en la pantalla esperando aprobación. No se ha hecho todavía.", ...extra });
