/** Nombres y formas del correo. Sin servidor: lo usa también la pantalla. */

export const CARPETAS = { entrada: "Entrada", enviados: "Enviados", archivo: "Archivados", spam: "Spam", papelera: "Papelera" } as const;
export type Carpeta = keyof typeof CARPETAS;

export interface Remitente {
  correo: string;
  nombre: string;
}
export interface Ausente {
  asunto: string;
  texto: string;
  desde: string;
  hasta: string;
}
export interface Buzon {
  id: number;
  direccion: string;
  nombre: string;
  remitentes: Remitente[];
  firma_id: number | null;
  foto: string;
  tono: string;
  ausente: Ausente | null;
  usado: number;
  cupo: number;
  problema: string;
  revisado_en: string | null;
}

export interface ReunionDelCorreo {
  titulo: string;
  enlace: string;
  /** Vacíos cuando el correo trae el enlace pero no dice cuándo. */
  dia: string;
  hora: string;
  minutos: number;
  estado: "preguntar" | "si" | "no";
}

export interface Mensaje {
  id: number;
  buzon_id: number;
  carpeta: Carpeta;
  hilo: string;
  de_nombre: string;
  de: string;
  para: string;
  cc: string;
  otro: string;
  asunto: string;
  resumen: string;
  en: string;
  leido: number;
  destacado: number;
  adjuntos: number;
  empresa_id: number | null;
  carpeta_id: number | null;
  /** Ya no está en Zoho: vive en el servidor. */
  guardado: number;
}
export interface EnLista extends Mensaje {
  cuantos: number;
  sinLeer: number;
}
export interface Adjunto {
  id: number;
  nombre: string;
  peso: number;
  dentro: number;
  cid: string;
}
export interface Abierto extends Mensaje {
  cuerpo: string;
  archivos: Adjunto[];
  reunion: ReunionDelCorreo | null;
  confiado: boolean;
}

export interface Archivo {
  /** Nombre del archivo guardado en el servidor. */
  ref: string;
  nombre: string;
  peso: number;
}
export const DISENOS = { sencillo: "Sencillo", marca: "Con la marca", boton: "Con botón" } as const;
export type Diseno = keyof typeof DISENOS;
export interface Salida {
  id: number;
  buzon_id: number;
  de: string;
  para: string;
  cc: string;
  cco: string;
  asunto: string;
  cuerpo: string;
  diseno: Diseno;
  boton: string;
  enlace: string;
  firma_id: number | null;
  adjuntos: Archivo[];
  modo: "nuevo" | "responder" | "todos" | "reenviar";
  mensaje_id: number | null;
  /** Días sin respuesta para volver a mirarlo; 0, nunca. */
  recordar: number;
  estado: "borrador" | "cola" | "enviando" | "enviado" | "error";
  sale_en: string | null;
  error: string;
  autor: string;
  origen: string;
  actualizado_en: string;
}

export interface DatosFirma {
  nombre: string;
  cargo: string;
  telefono: string;
  correo: string;
  web: string;
  foto: string;
  nota: string;
  color: string;
  /** Si está, reemplaza a lo demás: una firma traída de otro programa. */
  html: string;
}
export const FIRMA_VACIA: DatosFirma = { nombre: "", cargo: "", telefono: "", correo: "", web: "voltac.com.co", foto: "", nota: "", color: "#0a57f5", html: "" };
export interface Firma {
  id: number;
  nombre: string;
  datos: DatosFirma;
}
export interface Respuesta {
  id: number;
  nombre: string;
  asunto: string;
  cuerpo: string;
}
export interface CarpetaPropia {
  id: number;
  nombre: string;
  tono: string;
}
export interface Regla {
  id: number;
  campo: "de" | "para" | "asunto";
  valor: string;
  hacer: { empresa_id?: number; carpeta_id?: number; leido?: boolean; destacado?: boolean; archivar?: boolean };
  activa: number;
}

export interface Ajustes {
  /** Cuánto se espera antes de que salga, para poder arrepentirse. */
  deshacer: number;
  densidad: "amplia" | "compacta";
  imagenes: "preguntar" | "siempre";
  letra: number;
  diseno: Diseno;
  /** Porcentaje del cupo de Zoho desde el que se empieza a archivar y hasta el que se baja. */
  archivarDesde: number;
  archivarHasta: number;
  /** Empresas en cuyas reuniones el asistente entra sin preguntar. */
  asisteSiempre: number[];
}
export const AJUSTES: Ajustes = { deshacer: 10, densidad: "amplia", imagenes: "preguntar", letra: 16, diseno: "sencillo", archivarDesde: 70, archivarHasta: 60, asisteSiempre: [] };

export const pesoCorto = (bytes: number) => (bytes < 1024 ? `${bytes} B` : bytes < 1048576 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1048576).toLocaleString("es-CO", { maximumFractionDigits: 1 })} MB`);

/** «Laura <laura@x.com>, otro@x.com» → cada uno por su lado. Respeta las comas entre comillas. */
export function direcciones(texto: string): Remitente[] {
  return (texto.match(/(?:"[^"]*"|[^,;"])+/g) ?? [])
    .map((t) => {
      const m = /^(.*?)<\s*([^<>\s]+@[^<>\s]+)\s*>\s*$/.exec(t.trim());
      return m ? { nombre: m[1].trim().replace(/^"|"$/g, ""), correo: m[2].toLowerCase() } : { nombre: "", correo: t.trim().replace(/^<|>$/g, "").toLowerCase() };
    })
    .filter((d) => d.correo);
}
export const correoValido = (c: string) => /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[a-z]{2,}$/i.test(c);

/** De HTML a texto llano, para resúmenes y para el asistente. */
export function aTexto(html: string): string {
  return html
    .replace(/<(style|script|head|title)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>|<\/(p|div|tr|li|h[1-6])>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, n) => (Number(n) < 0x110000 ? String.fromCodePoint(Number(n)) : ""))
    .replace(/&amp;/gi, "&")
    .replace(/[ \t\u200b\u200c\ufeff]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
export const escapar = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
