import { hoy, sumarDias } from "@voltac/core/fechas";

/** Nombres, colores y reglas de clientes, proyectos y tickets. Sin servidor: lo usa también la pantalla. */

export const TIPOS = ["desarrollo", "piloto", "mantenimiento"] as const;
export type TipoProyecto = (typeof TIPOS)[number];
export const TIPO: Record<TipoProyecto, { nombre: string; que: string; fondo: string; tinta: string }> = {
  desarrollo: { nombre: "Desarrollo", que: "Construir un software nuevo, de la idea a la entrega.", fondo: "#ff9d1f", tinta: "#241300" },
  piloto: { nombre: "Piloto", que: "Probar un producto en una empresa durante unas semanas.", fondo: "#ffcf0d", tinta: "#17181f" },
  mantenimiento: { nombre: "Mantenimiento", que: "Cuidar algo ya entregado: ajustes, soporte y mejoras.", fondo: "#0b5b63", tinta: "#ffffff" },
};

export const ESTADOS_PROYECTO = { planeado: "Planeado", activo: "Activo", pausado: "En pausa", terminado: "Terminado", cancelado: "Cancelado" } as const;
export type EstadoProyecto = keyof typeof ESTADOS_PROYECTO;
export const vivo = (estado: string) => estado === "planeado" || estado === "activo" || estado === "pausado";

export const ESTADOS_TAREA = { por_hacer: "Por hacer", en_curso: "En curso", revision: "En revisión", hecha: "Hecha" } as const;
export type EstadoTarea = keyof typeof ESTADOS_TAREA;

export const CLASES_TICKET = { falla: "Falla", ajuste: "Ajuste", pregunta: "Pregunta", idea: "Idea" } as const;
export type ClaseTicket = keyof typeof CLASES_TICKET;
export const ESTADOS_TICKET = { nuevo: "Nuevo", en_curso: "En curso", esperando: "Esperando al cliente", resuelto: "Resuelto" } as const;
export type EstadoTicket = keyof typeof ESTADOS_TICKET;

export const PRIORIDADES = ["Alta", "Media", "Baja"] as const;
export type Prioridad = (typeof PRIORIDADES)[number];
export const COLOR_PRIORIDAD: Record<string, string> = {
  Alta: "bg-red-100 text-red-700 border-red-200",
  Media: "bg-amber-100 text-amber-700 border-amber-200",
  Baja: "bg-gray-100 text-gray-600 border-gray-200",
};
export const COLOR_ESTADO: Record<string, string> = {
  planeado: "bg-gray-100 text-gray-600 border-gray-200",
  activo: "bg-green-100 text-green-700 border-green-200",
  pausado: "bg-amber-100 text-amber-700 border-amber-200",
  terminado: "bg-blue-100 text-blue-700 border-blue-200",
  cancelado: "bg-red-100 text-red-700 border-red-200",
  nuevo: "bg-red-100 text-red-700 border-red-200",
  en_curso: "bg-blue-100 text-blue-700 border-blue-200",
  esperando: "bg-amber-100 text-amber-700 border-amber-200",
  resuelto: "bg-green-100 text-green-700 border-green-200",
};

/** Días hábiles para resolver, según la prioridad. */
const PLAZO: Record<string, number> = { Alta: 1, Media: 3, Baja: 7 };
export function limiteDe(prioridad: string, desde = hoy()): string {
  let dia = desde;
  for (let faltan = PLAZO[prioridad] ?? 3; faltan > 0; ) {
    dia = sumarDias(dia, 1);
    const semana = new Date(`${dia}T12:00:00Z`).getUTCDay();
    if (semana !== 0 && semana !== 6) faltan--;
  }
  return dia;
}

export const TONOS: Record<string, { nombre: string; fondo: string; tinta: string }> = {
  azul: { nombre: "Azul", fondo: "#93c3ee", tinta: "#0d2244" },
  naranja: { nombre: "Naranja", fondo: "#ff9d1f", tinta: "#241300" },
  rosado: { nombre: "Rosado", fondo: "#f86ca9", tinta: "#2e0517" },
  verde: { nombre: "Verde", fondo: "#1d6b41", tinta: "#ffffff" },
  morado: { nombre: "Morado", fondo: "#a294ff", tinta: "#17132f" },
  coral: { nombre: "Coral", fondo: "#ff7a4d", tinta: "#260b02" },
  petroleo: { nombre: "Petróleo", fondo: "#0b5b63", tinta: "#ffffff" },
  amarillo: { nombre: "Amarillo", fondo: "#ffcf0d", tinta: "#17181f" },
  vino: { nombre: "Vino", fondo: "#7a1d2b", tinta: "#ffffff" },
  menta: { nombre: "Menta", fondo: "#a9d8b4", tinta: "#0f3b2e" },
};
export const tonoDe = (tono?: string | null) => TONOS[tono ?? ""] ?? TONOS.azul;

/** Proveedores de correo de todo el mundo: su dominio no dice de qué empresa es nadie. */
const DE_TODOS = /^(gmail|hotmail|outlook|live|yahoo|icloud|me|msn|proton|protonmail|aol|zoho|zohomail)\./i;
export function dominioDe(correo: string | null | undefined): string {
  const d = String(correo ?? "").split("@")[1]?.trim().toLowerCase() ?? "";
  return d && d.includes(".") && !DE_TODOS.test(d) ? d : "";
}

export interface Empresa {
  id: number;
  nombre: string;
  nit: string;
  sector: string;
  ciudad: string;
  web: string;
  dominios: string[];
  tono: string;
  notas: string;
  siguiente: string;
  siguiente_en: string | null;
  archivada: number;
  contable_id: number | null;
}
export interface PersonaEmpresa {
  id: number;
  nombre: string;
  cargo: string;
  correo: string;
  telefono: string;
}
export interface Tarea {
  id: number;
  gestion_id: number;
  etapa_id: number | null;
  clase: "etapa" | "tarea" | "hito";
  titulo: string;
  detalle: string;
  estado: EstadoTarea;
  prioridad: string;
  responsable: string;
  inicia: string | null;
  termina: string | null;
  orden: number;
}
export interface Proyecto {
  id: number;
  nombre: string;
  tipo: TipoProyecto;
  empresa_id: number | null;
  empresa: string | null;
  tono: string | null;
  producto: string;
  estado: EstadoProyecto;
  inicia: string | null;
  termina: string | null;
  objetivo: string;
  responsable: string;
}
export interface Ticket {
  id: number;
  titulo: string;
  detalle: string;
  gestion_id: number | null;
  proyecto: string | null;
  empresa_id: number | null;
  empresa: string | null;
  clase: ClaseTicket;
  prioridad: string;
  estado: EstadoTicket;
  reporta: string;
  correo: string;
  correo_ref: string | null;
  limite: string | null;
  creado_en: string;
  resuelto_en: string | null;
}
export interface NotaCorta {
  id: number;
  texto: string;
  autor: string;
  automatica: number;
  creado_en: string;
}

/**
 * El cronograma con el que nace un proyecto, para no empezar en blanco. Los días van contados
 * desde que inicia; se cambian todos después.
 */
type Paso = { titulo: string; dias: [number, number]; tareas: { titulo: string; dia: number; hito?: true }[] };
export const PLANTILLAS: Record<TipoProyecto, Paso[]> = {
  piloto: [
    { titulo: "Preparación", dias: [0, 6], tareas: [{ titulo: "Reunión de arranque con el cliente", dia: 0, hito: true }, { titulo: "Definir qué se va a medir", dia: 2 }, { titulo: "Crear la cuenta y los usuarios", dia: 4 }, { titulo: "Cargar los datos iniciales", dia: 6 }] },
    { titulo: "Capacitación", dias: [7, 11], tareas: [{ titulo: "Capacitar a quienes lo van a usar", dia: 8 }, { titulo: "Primer día de uso real", dia: 11, hito: true }] },
    { titulo: "Uso acompañado", dias: [12, 39], tareas: [{ titulo: "Revisión de la primera semana", dia: 18 }, { titulo: "Revisión de mitad del piloto", dia: 25 }, { titulo: "Ajustes según lo que pidan", dia: 32 }] },
    { titulo: "Cierre", dias: [40, 45], tareas: [{ titulo: "Informe de resultados", dia: 42 }, { titulo: "Reunión de decisión", dia: 45, hito: true }] },
  ],
  desarrollo: [
    { titulo: "Definición", dias: [0, 10], tareas: [{ titulo: "Reunión de arranque", dia: 0, hito: true }, { titulo: "Escribir los requisitos", dia: 6 }, { titulo: "Aprobación del alcance", dia: 10, hito: true }] },
    { titulo: "Diseño", dias: [11, 22], tareas: [{ titulo: "Diseñar las pantallas", dia: 18 }, { titulo: "Aprobación del diseño", dia: 22, hito: true }] },
    { titulo: "Construcción", dias: [23, 64], tareas: [{ titulo: "Primera entrega para revisar", dia: 43 }, { titulo: "Segunda entrega para revisar", dia: 64 }] },
    { titulo: "Pruebas y entrega", dias: [65, 80], tareas: [{ titulo: "Pruebas con el cliente", dia: 72 }, { titulo: "Publicar", dia: 77 }, { titulo: "Entrega y capacitación", dia: 80, hito: true }] },
  ],
  mantenimiento: [
    { titulo: "Primer mes", dias: [0, 29], tareas: [{ titulo: "Revisar el estado actual", dia: 4 }, { titulo: "Comprobar las copias de seguridad", dia: 7 }, { titulo: "Informe del mes", dia: 29, hito: true }] },
  ],
};
