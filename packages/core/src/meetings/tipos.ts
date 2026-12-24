/**
 * Formas del módulo Meetings.
 *
 * Sin directiva: lo importan por igual el servidor y los componentes de cliente.
 */

export const PLATAFORMAS = ["meet", "teams", "zoom"] as const;
export type Plataforma = (typeof PLATAFORMAS)[number];

export const PLATAFORMA_ETIQUETA: Record<Plataforma, string> = {
  meet: "Google Meet",
  teams: "Microsoft Teams",
  zoom: "Zoom",
};

/**
 * Vida de una reunión.
 *
 * `en_curso` es el único estado en el que hay transcripción entrando. Si el
 * agente se cae a mitad, la reunión se queda en uno de los estados activos y
 * eso es lo que hace que el agente la retome al volver a arrancar.
 */
export const ESTADOS = [
  "programada",
  "entrando",
  "sala_espera",
  "en_curso",
  "procesando",
  "lista",
  "error",
  "cancelada",
] as const;
export type EstadoReunion = (typeof ESTADOS)[number];

export const ESTADO_ETIQUETA: Record<EstadoReunion, string> = {
  programada: "Programada",
  entrando: "Entrando",
  sala_espera: "En sala de espera",
  en_curso: "En curso",
  procesando: "Generando acta",
  lista: "Acta lista",
  error: "Con error",
  cancelada: "Cancelada",
};

export const ACTIVOS: readonly EstadoReunion[] = ["entrando", "sala_espera", "en_curso"];

export interface Reunion {
  id: number;
  titulo: string;
  plataforma: Plataforma;
  enlace: string;
  /** Hora local de Colombia, `YYYY-MM-DDTHH:MM`, igual que el calendario. */
  inicia_en: string;
  duracion_min: number;
  /** Si el asistente debe entrar solo cuando llegue la hora. */
  asistir: boolean;
  estado: EstadoReunion;
  detalle_estado: string | null;
  /** Lo que el dueño quiere que el asistente sepa antes de empezar. */
  contexto_previo: string | null;
  origen: "panel" | "calendario";
  iniciada_en: string | null;
  terminada_en: string | null;
  analisis: Analisis | null;
  acta: Acta | null;
}

export interface Segmento {
  id: number;
  rev: number;
  hablante: string;
  texto: string;
  /** Segundos desde el inicio de la reunión. */
  segundo: number;
}

export interface Participante {
  nombre: string;
  rol: string;
  /** En qué se basa el rol; vacío si todavía es una suposición sin apoyo. */
  evidencia?: string;
}

/** Foto que Claude rehace durante la reunión. Es también su propia memoria. */
export interface Analisis {
  proposito: string;
  resumen: string;
  tema_actual: string;
  participantes: Participante[];
  acuerdos: string[];
  preguntas_abiertas: string[];
}

export type TipoRecomendacion = "responder" | "preguntar" | "advertir" | "proponer";

export interface Recomendacion {
  id: number;
  tipo: TipoRecomendacion;
  titulo: string;
  texto: string;
  segundo: number;
}

export interface Mensaje {
  id: number;
  pregunta: string;
  respuesta: string | null;
  error: boolean;
}

export interface Compromiso {
  id: number;
  reunion_id: number;
  descripcion: string;
  responsable: string | null;
  /** `YYYY-MM-DD`, o nulo si nadie puso fecha. */
  fecha: string | null;
  hecho: boolean;
  actividad_id: number | null;
  reunion_titulo?: string;
}

export interface Acta {
  titulo: string;
  proposito: string;
  resumen_ejecutivo: string;
  objetivos: string[];
  participantes: (Participante & { aportes: string })[];
  temas: { titulo: string; desarrollo: string }[];
  puntos_clave: string[];
  hitos: string[];
  decisiones: string[];
  pendientes: { descripcion: string; responsable: string | null; fecha: string | null }[];
  proximos_pasos: string[];
  /** La conversación contada en orden, corregida y sin muletillas. */
  transcripcion_resumida: string;
}

/** Porcentajes del plan de Claude. Son de toda la cuenta, no solo de las reuniones. */
export interface Cuota {
  sesion: number | null;
  sesion_reinicia: string | null;
  semana: number | null;
  semana_reinicia: string | null;
  leida_en: string;
}

export interface Consumo {
  porTipo: { tipo: "vivo" | "chat" | "acta"; consultas: number; entrada: number; salida: number }[];
  antes: Cuota | null;
  despues: Cuota | null;
}

export interface EstadoAgente {
  cuota: Cuota | null;
  conectado: boolean;
  configurado: boolean;
  visto_en: string | null;
  claude: string | null;
  calendario: string | null;
}

/**
 * Plataforma a partir del enlace, o `null` si no es de ninguna de las tres.
 *
 * Compara el dominio completo y no "contiene": el enlace acaba abierto en un
 * navegador con una cuenta iniciada, así que `zoom.us.otrositio.com` no puede
 * pasar por Zoom.
 */
export function plataformaDe(enlace: string): Plataforma | null {
  let u: URL;
  try {
    u = new URL(enlace);
  } catch {
    return null;
  }
  if (u.protocol !== "https:") return null;
  const h = u.hostname.toLowerCase();
  const es = (d: string) => h === d || h.endsWith(`.${d}`);
  if (h === "meet.google.com") return "meet";
  if (h === "teams.microsoft.com" || h === "teams.live.com" || h === "teams.cloud.microsoft") return "teams";
  if (es("zoom.us")) return "zoom";
  return null;
}

/** `83` → `1:23`; `3723` → `1:02:03`. */
export function reloj(segundos: number): string {
  const s = Math.max(0, Math.floor(segundos));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${r}` : `${m}:${r}`;
}
