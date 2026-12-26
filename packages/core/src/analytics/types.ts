/** Formas de los datos de analítica. Aparte, para que las use también el navegador. */

/** Cuántos días se pueden mirar. */
export const PERIODOS = [7, 30, 90, 180] as const;

export interface CifrasAnalitica {
  visitantes: number;
  vistas: number;
  /** Cuánto se queda alguien en una página, en segundos. */
  segundos: number;
  /** De 0 a 1. */
  desdeCelular: number;
  /** Quienes dejaron sus datos en la página. */
  contactos: number;
}

export interface Evento {
  id: number;
  at: string;
  event: string;
  path: string | null;
  referrer: string | null;
  duration: number;
}

export interface Analitica {
  desde: string;
  hasta: string;
  ahora: CifrasAnalitica;
  /** Lo mismo en los días justo anteriores, para saber si sube o baja. */
  antes: CifrasAnalitica;
  porDia: { dia: string; visitantes: number; vistas: number }[];
  paginas: { path: string; vistas: number }[];
  origenes: { nombre: string; visitantes: number }[];
  eventos: Evento[];
}

export const EVENTOS: Record<string, string> = {
  page_view: "Abrió la página",
  time_spent: "Se fue de la página",
  click_cotizar: "Envió sus datos",
};

const CONOCIDOS: [RegExp, string][] = [
  [/(^|\.)google\./, "Google"],
  [/(^|\.)bing\.com$/, "Bing"],
  [/linkedin\.com$|^lnkd\.in$/, "LinkedIn"],
  [/instagram\.com$/, "Instagram"],
  [/facebook\.com$|^fb\.me$/, "Facebook"],
  [/whatsapp\.com$|^wa\.me$/, "WhatsApp"],
  [/youtube\.com$|^youtu\.be$/, "YouTube"],
  [/^t\.co$|(^|\.)x\.com$|twitter\.com$/, "X"],
  [/chatgpt\.com$|openai\.com$/, "ChatGPT"],
];

/** De dónde llegó alguien: «Google», «LinkedIn», el sitio que lo enlazó o «Directo». */
export function origenDe(referrer: string | null): string {
  if (!referrer) return "Directo";
  let sitio: string;
  try {
    sitio = new URL(referrer).hostname.replace(/^www\./, "");
  } catch {
    return "Directo";
  }
  return CONOCIDOS.find(([quien]) => quien.test(sitio))?.[1] ?? sitio;
}
