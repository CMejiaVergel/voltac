import { hoy, sumarDias } from "@voltac/core/fechas";
import { HITO } from "./solar/comun";

/** Nombres, colores y reglas de clientes, proyectos y tickets. Sin servidor: lo usa también la pantalla. */

/** Qué clases de proyecto hace cada marca. */
export const TIPOS_DE = {
  systems: ["desarrollo", "piloto", "mantenimiento"],
  energy: ["fv_red", "fv_hibrido", "fv_aislado", "fv_mantenimiento"],
} as const;
export type TipoProyecto = (typeof TIPOS_DE)[keyof typeof TIPOS_DE][number];
export const tiposDe = (marca: string): readonly TipoProyecto[] => (marca === "energy" ? TIPOS_DE.energy : TIPOS_DE.systems);
/** Una instalación fotovoltaica lleva además ficha del sistema, materiales, cotización y trámites. */
export const esSolar = (tipo?: string | null) => !!tipo?.startsWith("fv_");
export const TIPO: Record<TipoProyecto, { nombre: string; que: string; fondo: string; tinta: string }> = {
  desarrollo: { nombre: "Desarrollo", que: "Construir un software nuevo, de la idea a la entrega.", fondo: "#ff9d1f", tinta: "#241300" },
  piloto: { nombre: "Piloto", que: "Probar un producto en una empresa durante unas semanas.", fondo: "#ffcf0d", tinta: "#17181f" },
  mantenimiento: { nombre: "Mantenimiento", que: "Cuidar algo ya entregado: ajustes, soporte y mejoras.", fondo: "#0b5b63", tinta: "#ffffff" },
  fv_red: { nombre: "Conectado a la red", que: "Baja la factura y entrega a la red lo que sobra.", fondo: "#ffcf0d", tinta: "#17181f" },
  fv_hibrido: { nombre: "Híbrido con baterías", que: "Conectado a la red, con respaldo cuando se va la luz.", fondo: "#ff9d1f", tinta: "#241300" },
  fv_aislado: { nombre: "Aislado", que: "Energía propia donde no llega la red.", fondo: "#1d6b41", tinta: "#ffffff" },
  fv_mantenimiento: { nombre: "Mantenimiento", que: "Limpieza, revisión y reparación de un sistema ya instalado.", fondo: "#0b5b63", tinta: "#ffffff" },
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
  fv_red: [
    { titulo: "Visita y diseño", dias: [0, 9], tareas: [{ titulo: "Visita técnica al sitio", dia: 2 }, { titulo: "Revisar cubierta, sombras y tablero eléctrico", dia: 3 }, { titulo: "Diseño y memoria de cálculo", dia: 7 }, { titulo: "Planos y diagrama unifilar", dia: 9 }] },
    { titulo: "Cotización y contrato", dias: [10, 19], tareas: [{ titulo: "Enviar la cotización", dia: 11 }, { titulo: HITO.cotizacion, dia: 17, hito: true }, { titulo: "Firmar el contrato y recibir el anticipo", dia: 19 }] },
    { titulo: "Trámites y compras", dias: [20, 44], tareas: [{ titulo: "Radicar la solicitud de conexión", dia: 22 }, { titulo: "Pedir los equipos y la estructura", dia: 23 }, { titulo: HITO.conexion, dia: 42, hito: true }, { titulo: HITO.materiales, dia: 44, hito: true }] },
    { titulo: "Montaje", dias: [45, 56], tareas: [{ titulo: "Plan de seguridad y permisos de trabajo en alturas", dia: 45 }, { titulo: "Instalar la estructura", dia: 48 }, { titulo: "Montar los paneles", dia: 51 }, { titulo: "Inversor, tableros y cableado", dia: 54 }, { titulo: "Puesta a tierra", dia: 56 }] },
    { titulo: "Pruebas y legalización", dias: [57, 80], tareas: [{ titulo: "Pruebas y puesta en marcha", dia: 58 }, { titulo: HITO.retie, dia: 66, hito: true }, { titulo: HITO.medidor, dia: 77, hito: true }, { titulo: "Sistema conectado y generando", dia: 80, hito: true }] },
    { titulo: "Entrega", dias: [81, 87], tareas: [{ titulo: "Configurar el monitoreo y capacitar al cliente", dia: 83 }, { titulo: "Entregar planos, manuales y garantías", dia: 85 }, { titulo: "Acta de entrega firmada", dia: 87, hito: true }] },
  ],
  fv_hibrido: [
    { titulo: "Visita y diseño", dias: [0, 9], tareas: [{ titulo: "Visita técnica al sitio", dia: 2 }, { titulo: "Revisar cubierta, sombras y tablero eléctrico", dia: 3 }, { titulo: "Diseño y memoria de cálculo", dia: 7 }, { titulo: "Planos y diagrama unifilar", dia: 9 }] },
    { titulo: "Cotización y contrato", dias: [10, 19], tareas: [{ titulo: "Enviar la cotización", dia: 11 }, { titulo: HITO.cotizacion, dia: 17, hito: true }, { titulo: "Firmar el contrato y recibir el anticipo", dia: 19 }] },
    { titulo: "Trámites y compras", dias: [20, 44], tareas: [{ titulo: "Radicar la solicitud de conexión", dia: 22 }, { titulo: "Pedir los equipos y la estructura", dia: 23 }, { titulo: HITO.conexion, dia: 42, hito: true }, { titulo: HITO.materiales, dia: 44, hito: true }] },
    { titulo: "Montaje", dias: [45, 58], tareas: [{ titulo: "Plan de seguridad y permisos de trabajo en alturas", dia: 45 }, { titulo: "Instalar la estructura", dia: 48 }, { titulo: "Montar los paneles", dia: 51 }, { titulo: "Instalar el banco de baterías", dia: 53 }, { titulo: "Inversor, tableros y cableado", dia: 56 }, { titulo: "Puesta a tierra", dia: 58 }] },
    { titulo: "Pruebas y legalización", dias: [59, 82], tareas: [{ titulo: "Pruebas y puesta en marcha", dia: 60 }, { titulo: HITO.retie, dia: 68, hito: true }, { titulo: HITO.medidor, dia: 79, hito: true }, { titulo: "Sistema conectado y generando", dia: 82, hito: true }] },
    { titulo: "Entrega", dias: [83, 89], tareas: [{ titulo: "Configurar el monitoreo y capacitar al cliente", dia: 85 }, { titulo: "Entregar planos, manuales y garantías", dia: 87 }, { titulo: "Acta de entrega firmada", dia: 89, hito: true }] },
  ],
  fv_aislado: [
    { titulo: "Visita y diseño", dias: [0, 9], tareas: [{ titulo: "Visita técnica al sitio", dia: 2 }, { titulo: "Revisar cubierta, sombras y tablero eléctrico", dia: 3 }, { titulo: "Diseño y memoria de cálculo", dia: 7 }, { titulo: "Planos y diagrama unifilar", dia: 9 }] },
    { titulo: "Cotización y contrato", dias: [10, 19], tareas: [{ titulo: "Enviar la cotización", dia: 11 }, { titulo: HITO.cotizacion, dia: 17, hito: true }, { titulo: "Firmar el contrato y recibir el anticipo", dia: 19 }] },
    { titulo: "Compras", dias: [20, 40], tareas: [{ titulo: "Pedir los equipos y la estructura", dia: 21 }, { titulo: HITO.materiales, dia: 40, hito: true }] },
    { titulo: "Montaje", dias: [41, 54], tareas: [{ titulo: "Plan de seguridad y permisos de trabajo en alturas", dia: 41 }, { titulo: "Instalar la estructura", dia: 44 }, { titulo: "Montar los paneles", dia: 47 }, { titulo: "Instalar el banco de baterías", dia: 49 }, { titulo: "Inversor, tableros y cableado", dia: 52 }, { titulo: "Puesta a tierra", dia: 54 }] },
    { titulo: "Pruebas y certificación", dias: [55, 65], tareas: [{ titulo: "Pruebas y puesta en marcha", dia: 56 }, { titulo: HITO.retie, dia: 65, hito: true }] },
    { titulo: "Entrega", dias: [66, 72], tareas: [{ titulo: "Configurar el monitoreo y capacitar al cliente", dia: 68 }, { titulo: "Entregar planos, manuales y garantías", dia: 70 }, { titulo: "Acta de entrega firmada", dia: 72, hito: true }] },
  ],
  fv_mantenimiento: [
    { titulo: "Visita de mantenimiento", dias: [0, 5], tareas: [{ titulo: "Revisar la generación y las alarmas del inversor", dia: 0 }, { titulo: "Limpiar los paneles", dia: 1 }, { titulo: "Revisar conexiones, protecciones y puesta a tierra", dia: 1 }, { titulo: "Revisar la estructura y las fijaciones", dia: 1 }, { titulo: "Informe con fotos y recomendaciones", dia: 5, hito: true }] },
  ],
};
