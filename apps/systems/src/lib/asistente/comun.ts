/** Formas del asistente. Sin servidor: lo usa también la pantalla. */

export const MODELOS = { haiku: "Rápido", sonnet: "Normal", opus: "A fondo" } as const;
export type Modelo = keyof typeof MODELOS;

export interface Charla {
  id: number;
  titulo: string;
  tocada_en: string;
}
export type EstadoPropuesta = "pendiente" | "haciendo" | "hecha" | "rechazada" | "error";
export interface Propuesta {
  id: number;
  turno_id: number;
  clase: string;
  datos: Record<string, unknown>;
  estado: EstadoPropuesta;
  dicho: string;
}
export interface Turno {
  id: number;
  charla_id: number;
  pregunta: string;
  respuesta: string;
  estado: "cola" | "corriendo" | "listo" | "error" | "detenido";
  pasos: string[];
  error: string;
  modelo: Modelo;
  entrada: number;
  salida: number;
  creado_en: string;
  propuestas: Propuesta[];
}
export interface Cuota {
  sesion: number | null;
  sesion_reinicia: string | null;
  semana: number | null;
  semana_reinicia: string | null;
  leida_en: string;
}
export interface EstadoAsistente {
  conectado: boolean;
  cuota: Cuota | null;
  /** Consumo del asistente en los últimos 30 días. */
  mes: { preguntas: number; entrada: number; salida: number };
}
