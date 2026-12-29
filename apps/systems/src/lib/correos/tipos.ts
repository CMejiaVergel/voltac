/** Lo que comparten el panel, la página y el servidor de correos. Este archivo no importa nada. */

export const TIPOS_BLOQUE = ["titulo", "texto", "imagen", "boton", "articulo", "linea"] as const;
export type TipoBloque = (typeof TIPOS_BLOQUE)[number];

/** Un pedazo del correo. Cada tipo usa solo los campos que necesita. */
export interface BloqueCorreo {
  tipo: TipoBloque;
  texto?: string;
  url?: string;
  imagen?: string;
  alt?: string;
  titulo?: string;
}

/** Un correo sin destinatarios: lo que guarda una plantilla y lo que copia cada envío. */
export interface Correo {
  asunto: string;
  /** Lo que se lee al lado del asunto antes de abrirlo. */
  previo: string;
  titular: string;
  tono: string;
  bloques: BloqueCorreo[];
}

export const CORREO_VACIO: Correo = { asunto: "", previo: "", titular: "", tono: "sol", bloques: [{ tipo: "texto", texto: "Hola {nombre}:" }] };

export interface Plantilla extends Correo {
  id: number;
  nombre: string;
  /** El recurso que se entrega con ella. Vacío en las demás. */
  recurso: string | null;
  actualizado_en: string;
}

export type EstadoContacto = "activo" | "baja" | "rebotado";
export interface Contacto {
  id: number;
  email: string;
  nombre: string;
  empresa: string;
  origen: string;
  etiquetas: string[];
  estado: EstadoContacto;
  permiso_texto: string;
  permiso_en: string;
  creado_en: string;
  baja_en: string | null;
  recibidos: number;
}

export type EstadoCampana = "borrador" | "programada" | "enviando" | "pausada" | "enviada";
export interface Campana extends Correo {
  id: number;
  nombre: string;
  /** Vacío: a todos los que se pueden escribir. */
  etiquetas: string[];
  estado: EstadoCampana;
  sale_en: string | null;
  terminada_en: string | null;
  creado_por: string;
  actualizado_en: string;
  total: number;
  enviados: number;
  fallidos: number;
  omitidos: number;
  clics: number;
  bajas: number;
}

export interface Ajustes {
  conectado: boolean;
  remitente: string;
  correo: string;
  responder: string;
  servidor: string;
  puerto: number;
  por_dia: number;
  /** Lo último que falló al enviar. Vacío si va bien. */
  problema: string;
  tieneClave: boolean;
  /** Si está guardado el secreto con el que Resend firma sus avisos de rebotes y quejas. */
  tieneAvisos: boolean;
  /** Cuántos han salido en las últimas 24 horas. */
  hoy: number;
  enCola: number;
}

/** Resend acepta todo lo que se le entrega y avisa después si rebotó. Se entra siempre con el mismo usuario y con una clave propia, no con la de un buzón. */
export const RESEND = "smtp.resend.com";
export const usuarioDe = (servidor: string, correo: string) => (servidor === RESEND ? "resend" : correo);

export const CORREO_VALIDO = /^[^\s@<>(),;:"[\]\\]+@[^\s@<>(),;:"[\]\\]+\.[a-z0-9-]{2,}$/i;
export const esCorreo = (v: unknown): v is string => typeof v === "string" && v.length <= 160 && CORREO_VALIDO.test(v);
export const limpiarCorreo = (v: unknown) => String(v ?? "").trim().toLowerCase();

/** Qué le falta a un correo para poder salir. */
export function faltaEn(c: Correo): string | null {
  if (!c.asunto.trim()) return "Escribe el asunto.";
  if (!c.titular.trim()) return "Escribe el título que abre el correo.";
  if (!c.bloques.some((b) => b.tipo !== "linea")) return "El correo no tiene contenido.";
  for (const b of c.bloques) {
    if ((b.tipo === "texto" || b.tipo === "titulo") && !b.texto?.trim()) return "Hay un bloque de texto vacío. Escríbelo o quítalo.";
    if (b.tipo === "imagen" && !b.imagen) return "Hay una imagen sin foto. Súbela o quita el bloque.";
    if (b.tipo === "boton" && (!b.texto?.trim() || !direccionDe(b.url))) return "Un botón necesita su texto y un enlace que empiece por https://.";
    if (b.tipo === "articulo" && !b.titulo) return "Escoge el artículo que va en el correo.";
    if (b.tipo === "imagen" && b.url && !direccionDe(b.url)) return "El enlace de la imagen debe empezar por https://.";
  }
  return null;
}

const SITIO = "https://voltac.com.co";
/** La dirección completa: en un correo no sirven las que empiezan por «/». Vacía si no es de fiar. */
export function direccionDe(url: string | undefined): string {
  const u = (url ?? "").trim();
  if (/^(mailto:|tel:)[^\s"'<>]+$/i.test(u)) return u;
  try {
    const d = new URL(u.startsWith("/") && !u.startsWith("//") ? SITIO + u : u);
    return d.protocol === "https:" || d.protocol === "http:" ? d.href : "";
  } catch {
    return "";
  }
}
