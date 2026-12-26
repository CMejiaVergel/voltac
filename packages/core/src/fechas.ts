/**
 * Fechas del panel, en hora de Colombia.
 *
 * En las bases conviven dos clases de fecha, y confundirlas corría un día o cinco horas:
 *
 *  - un **día** («2026-12-26»): una emisión, un vencimiento, un seguimiento. No tiene hora.
 *    `new Date("2026-12-26")` lo toma como la medianoche de Londres, que en Colombia todavía
 *    es el 25.
 *  - un **instante** («2026-12-26 19:54:47»): lo escribe SQLite en hora universal y sin
 *    decirlo. Leído tal cual, sale cinco horas adelantado.
 *
 * Este archivo no importa nada: lo usan por igual la interfaz y el servidor.
 */

const ZONA = "America/Bogota";
/** Colombia no cambia de hora en el año: son siempre cinco horas menos. */
const DESFASE = 5 * 3_600_000;
const UN_DIA = 86_400_000;

type Formato = Intl.DateTimeFormatOptions;

/** El día de hoy. Con `toISOString()`, después de las siete de la noche ya era mañana. */
export function hoy(): string {
  return new Date(Date.now() - DESFASE).toISOString().slice(0, 10);
}

/** A mediodía universal: ningún huso lo corre al día de al lado. */
function aFecha(dia: string): Date {
  return new Date(`${dia.slice(0, 10)}T12:00:00Z`);
}

export function esDia(valor: unknown): valor is string {
  return typeof valor === "string" && /^\d{4}-\d{2}-\d{2}/.test(valor) && !Number.isNaN(+aFecha(valor));
}

export function sumarDias(dia: string, dias: number): string {
  return new Date(+aFecha(dia) + dias * UN_DIA).toISOString().slice(0, 10);
}

/** Días que faltan para una fecha; negativo si ya pasó. */
export function diasHasta(dia: string): number {
  return Math.round((+aFecha(dia) - +aFecha(hoy())) / UN_DIA);
}

/** «2026-12-26» → «26 dic 2026» */
export function verDia(dia: string | null | undefined, formato?: Formato): string {
  if (!esDia(dia)) return dia || "—";
  const texto = aFecha(dia).toLocaleDateString("es-CO", {
    ...(formato ?? { day: "numeric", month: "short", year: "numeric" }),
    timeZone: "UTC",
  });
  return formato ? texto : texto.replace(/ de /g, " ").replace(/\./g, "");
}

/** «2026-12» → «dic 2026» */
export function verMes(mes: string): string {
  return verDia(`${mes}-01`, { month: "short", year: "numeric" }).replace(/ de /g, " ").replace(/\./g, "");
}

/** Los últimos meses, del más viejo al de hoy: «2026-11», «2026-12»… */
export function ultimosMeses(cuantos: number, hasta = hoy()): string[] {
  const [ano, mes] = hasta.split("-").map(Number);
  return Array.from({ length: cuantos }, (_, i) =>
    new Date(Date.UTC(ano, mes - cuantos + i, 1)).toISOString().slice(0, 7),
  );
}

/** Lo que guarda SQLite —hora universal sin la «Z»— o cualquier fecha ISO. */
export function instante(valor: string | null | undefined): Date | null {
  if (!valor) return null;
  const texto = valor.trim().replace(" ", "T");
  const conHora = texto.length <= 10 ? `${texto}T12:00:00Z` : /(z|[+-]\d{2}:?\d{2})$/i.test(texto) ? texto : `${texto}Z`;
  const fecha = new Date(conHora);
  return Number.isNaN(+fecha) ? null : fecha;
}

/** Un instante, en hora de Colombia: «26 dic 2026, 2:54 p. m.» */
export function verInstante(valor: string | null | undefined, formato?: Formato): string {
  const fecha = instante(valor);
  if (!fecha) return "—";
  return fecha
    .toLocaleString("es-CO", {
      ...(formato ?? { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }),
      timeZone: ZONA,
    })
    .replace(/ de /g, " ");
}

/** El día de Colombia en que cayó un instante. */
export function diaDe(valor: string | null | undefined): string {
  const fecha = instante(valor);
  return fecha ? new Date(+fecha - DESFASE).toISOString().slice(0, 10) : "";
}
