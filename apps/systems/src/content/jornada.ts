/**
 * La página de inicio se recorre como un día de trabajo.
 *
 * Aquí viven solo las horas y a qué servicio corresponde cada una. Los textos
 * de los servicios siguen saliendo de `services.ts`: cambiar el portafolio no
 * obliga a tocar este archivo.
 */
export interface Momento {
  id: string;
  /** Minutos desde la medianoche. */
  minutos: number;
  /** Servicio del portafolio que se cuenta a esa hora. */
  slug?: string;
}

export const JORNADA: Momento[] = [
  { id: "amanecer", minutos: 5 * 60 + 50 },
  { id: "diagnostico", minutos: 7 * 60, slug: "diagnostico-consultoria-formacion" },
  { id: "automatizacion", minutos: 8 * 60 + 30, slug: "automatizacion-trabajo-repetitivo" },
  { id: "operaciones", minutos: 10 * 60, slug: "operaciones-y-cumplimiento" },
  { id: "programas", minutos: 12 * 60, slug: "programas-y-aplicaciones-a-la-medida" },
  { id: "informacion", minutos: 14 * 60 + 30, slug: "informacion-ordenada-para-decidir" },
  { id: "presencia", minutos: 16 * 60, slug: "presencia-digital-y-clientes" },
  { id: "origen", minutos: 16 * 60 + 50 },
  { id: "cierre", minutos: 17 * 60 + 40 },
  { id: "noche", minutos: 19 * 60 },
];

/** 5:50 a. m., 12:00 m., 2:30 p. m. */
export function horaTexto(minutos: number): string {
  const total = Math.round(minutos) % 1440;
  const h24 = Math.floor(total / 60);
  const m = String(total % 60).padStart(2, "0");
  const h = h24 % 12 === 0 ? 12 : h24 % 12;
  if (h24 === 12 && total % 60 === 0) return `${h}:${m} m.`;
  return `${h}:${m} ${h24 < 12 ? "a. m." : "p. m."}`;
}

export function momento(id: string): Momento {
  const m = JORNADA.find((x) => x.id === id);
  if (!m) throw new Error(`No hay un momento «${id}» en la jornada`);
  return m;
}
