/**
 * La página de inicio se recorre como un día de trabajo.
 *
 * Aquí viven solo las horas y a qué solución corresponde cada una. Los textos
 * siguen saliendo de `services.ts`: cambiar una frase no obliga a tocar este
 * archivo.
 */
export interface Momento {
  id: string;
  /** Minutos desde la medianoche. */
  minutos: number;
  /** Solución que se cuenta a esa hora. */
  slug?: string;
  /** Nombre en la línea del día. Sin él, solo queda la raya. */
  corto?: string;
}

export const JORNADA: Momento[] = [
  { id: "portada", minutos: 5 * 60 + 50 },
  { id: "herramientas", minutos: 7 * 60, slug: "herramientas-y-equipos", corto: "Tools" },
  { id: "mantenimiento", minutos: 8 * 60 + 30, slug: "mantenimiento-de-equipos", corto: "Maintenance" },
  { id: "planta", minutos: 10 * 60, slug: "planta-en-una-pantalla", corto: "Digital Twins" },
  { id: "obras", minutos: 12 * 60, slug: "avance-de-obras", corto: "Projects" },
  { id: "medida", minutos: 14 * 60 + 30, slug: "programas-a-la-medida", corto: "A la medida" },
  { id: "empieza", minutos: 15 * 60 + 30, corto: "Cómo se empieza" },
  { id: "informacion", minutos: 16 * 60 + 10 },
  { id: "quien", minutos: 16 * 60 + 50 },
  { id: "cierre", minutos: 17 * 60 + 40, corto: "Hablemos" },
  { id: "noche", minutos: 19 * 60 },
];

/** 5:50 a. m., 12:00 m., 2:30 p. m. */
export function horaTexto(minutos: number): string {
  const total = Math.round(minutos) % 1440;
  const h24 = Math.floor(total / 60);
  const m = String(total % 60).padStart(2, "0");
  const h = h24 % 12 === 0 ? 12 : h24 % 12;
  if (h24 === 12 && total % 60 === 0) return `${h}:${m} m.`;
  return `${h}:${m}\u00a0${h24 < 12 ? "a" : "p"}.\u00a0m.`;
}

/** 07:00, para el atributo `dateTime`. */
export function hora24(minutos: number): string {
  return `${String(Math.floor(minutos / 60)).padStart(2, "0")}:${String(minutos % 60).padStart(2, "0")}`;
}

export function momento(id: string): Momento {
  const m = JORNADA.find((x) => x.id === id);
  if (!m) throw new Error(`No hay un momento «${id}» en la jornada`);
  return m;
}
