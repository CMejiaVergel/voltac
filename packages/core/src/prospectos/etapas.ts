/**
 * El camino de un lead, del primer contacto a la venta.
 *
 * La tabla del panel, la ficha y el asistente de WhatsApp tenían cada uno su lista: una etapa
 * puesta en un sitio no existía en el otro, y el desplegable terminaba mostrando la primera.
 * Aquí está la única que vale. Los nombres de antes se siguen entendiendo.
 *
 * Este archivo no toca la base: lo usan por igual la interfaz y el servidor.
 */
export const ETAPAS = [
  "Nuevo Prospecto",
  "Contactado",
  "En análisis",
  "Reunión Agendada",
  "Cotización Enviada",
  "Negociación",
  "Ganado",
  "Perdido",
];

const DE_ANTES: Record<string, string> = { Nuevo: "Nuevo Prospecto", "Propuesta enviada": "Cotización Enviada" };

export const etapaDe = (valor: string | null | undefined): string => DE_ANTES[valor ?? ""] ?? (valor || ETAPAS[0]);

export const cerrada = (etapa: string | null | undefined) => ["Ganado", "Perdido"].includes(etapaDe(etapa));

/**
 * Lo automático solo empuja hacia adelante. A alguien en «Negociación» que responde un mensaje
 * viejo no se le puede devolver a «Contactado», ni reabrir a quien se cerró a mano.
 */
export function avanza(actual: string | null | undefined, nueva: string): boolean {
  return !cerrada(actual) && ETAPAS.indexOf(etapaDe(nueva)) > ETAPAS.indexOf(etapaDe(actual));
}

/** De quién es el turno: si nadie le ha hablado, si le toca responder a él o si nos toca a nosotros. */
export const ESTADOS = ["Pendiente de contacto", "Esperando respuesta", "Requiere seguimiento", "Cerrado"];

/** Con qué estado se entra a cada etapa. */
export const ESTADO_AL_ENTRAR: Record<string, string> = {
  "Nuevo Prospecto": "Pendiente de contacto",
  Contactado: "Esperando respuesta",
  "En análisis": "Requiere seguimiento",
  "Reunión Agendada": "Requiere seguimiento",
  "Cotización Enviada": "Esperando respuesta",
  Negociación: "Requiere seguimiento",
  Ganado: "Cerrado",
  Perdido: "Cerrado",
};

export const PRIORIDADES = ["Alta", "Media", "Baja"];

/** Por qué no se cerró. Sin esto nadie sabe qué corregir: si el precio, la demora o a quién se le habla. */
export const MOTIVOS = [
  "No respondió",
  "Por precio",
  "Lo aplazó",
  "Eligió a otra empresa",
  "No era lo que buscaba",
  "Otro motivo",
];
