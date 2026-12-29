import type { Evento } from "@voltac/core/accounting/ui/calendario/components/EventoModal";

/** El calendario general: de dónde viene cada cosa y qué se puede hacer con ella. */

export const ORIGENES = {
  reuniones: { nombre: "Reuniones", ruta: "/admin/meetings" },
  clientes: { nombre: "Clientes", ruta: "/admin/clientes" },
  proyectos: { nombre: "Proyectos", ruta: "/admin/gestion" },
  contabilidad: { nombre: "Contabilidad", ruta: "/admin/accounting" },
  web: { nombre: "Página web", ruta: "/admin/news" },
  correo: { nombre: "Correo", ruta: "/admin/bandeja" },
  recordatorios: { nombre: "Recordatorios", ruta: "/admin/calendario" },
} as const;
export type Origen = keyof typeof ORIGENES;

/** Las reuniones y los buzones se manejan solo en el panel de Systems. */
export const origenesDe = (marca: string) => (Object.keys(ORIGENES) as Origen[]).filter((o) => marca !== "energy" || (o !== "reuniones" && o !== "correo"));

export interface Cita {
  /** «lead:12»: de qué tabla sale y cuál es. Lo repetido lleva además su día. */
  clave: string;
  origen: Origen;
  /** «Factura por cobrar», «Seguimiento»… */
  que: string;
  titulo: string;
  detalle: string;
  dia: string;
  /** Último día, cuando dura varios. */
  hasta: string;
  hora: string | null;
  minutos: number;
  /** Hecha, cancelada o ya pasada sin nada que hacer. */
  cerrada: boolean;
  /** Dónde se maneja. */
  href: string;
  puede: { mover?: true; hecha?: true; borrar?: true; editar?: true; responder?: true };
  /** En una reunión: si el asistente va a entrar. */
  asiste?: boolean;
  enlace?: string;
  /** El evento contable completo, para editarlo con su propio formulario. */
  evento?: Evento;
}

export const TIPOS_RECORDATORIO = { recordatorio: "Recordatorio", reunion: "Cita", publicacion: "Publicación", grabacion: "Grabación", edicion: "Edición", campana: "Campaña" } as const;
