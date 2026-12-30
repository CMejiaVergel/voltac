/**
 * Lo que la pantalla y el servidor tienen que entender igual: impuestos, estados y cuentas.
 *
 * Estaba copiado en cada ventana y en cada ruta, y por eso la misma cotización se sumaba de
 * una forma al crearla y de otra al editarla. No depende de nada del servidor.
 */
import { hoy } from "../fechas";

export const IVA: Record<string, number> = { "1": 19, "2": 5, "3": 0, "4": 0 };

export const IMPUESTOS = [
  { id: "", nombre: "Sin impuesto" },
  { id: "1", nombre: "IVA 19%" },
  { id: "2", nombre: "IVA 5%" },
  { id: "3", nombre: "Excluido 0%" },
  { id: "4", nombre: "Exento 0%" },
];

export const MONEDAS = ["COP", "USD", "EUR"];

export const MEDIOS_PAGO = ["Transferencia", "Efectivo", "Tarjeta de Crédito", "Tarjeta de Débito", "Cheque"];

/** Un renglón de una cotización o de una factura. */
export interface Renglon {
  description: string;
  quantity: number | string;
  unit_price: number | string;
  discount_pct: number | string;
  tax_id: number | string | null;
}

export const tasa = (tax_id: Renglon["tax_id"]) => IVA[String(tax_id ?? "")] ?? 0;

/** Valor de un renglón con su descuento y antes de impuestos. */
export const neto = (r: Renglon) =>
  (Number(r.quantity) || 0) * (Number(r.unit_price) || 0) * (1 - (Number(r.discount_pct) || 0) / 100);

const alCentavo = (n: number) => Math.round(n * 100) / 100;

/**
 * El descuento general va antes del impuesto: un descuento que consta en la factura baja la
 * base del IVA. Se restaba al final y se cobraba impuesto sobre plata que no se cobraba.
 */
export function totales(renglones: Renglon[], descuento: number | string = 0) {
  const queda = 1 - (Number(descuento) || 0) / 100;
  let subtotal = 0;
  let impuestos = 0;
  for (const r of renglones) {
    subtotal += neto(r);
    impuestos += (neto(r) * queda * tasa(r.tax_id)) / 100;
  }
  return {
    subtotal: alCentavo(subtotal),
    tax_total: alCentavo(impuestos),
    total: alCentavo(subtotal * queda + impuestos),
  };
}

export function dinero(valor: number | null | undefined, moneda = "COP"): string {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: moneda || "COP",
    minimumFractionDigits: 0,
    maximumFractionDigits: (moneda || "COP") === "COP" ? 0 : 2,
  }).format(valor || 0);
}

/** Suma sin mezclar monedas: «$ 1.200.000 + US$ 300». */
export function sumar<T extends { currency?: string | null }>(filas: T[], valor: (fila: T) => number): string {
  const porMoneda = new Map<string, number>([["COP", 0]]);
  for (const f of filas) porMoneda.set(f.currency || "COP", (porMoneda.get(f.currency || "COP") ?? 0) + valor(f));
  const conValor = [...porMoneda].filter(([, v]) => v !== 0);
  return (conValor.length ? conValor : [["COP", 0] as [string, number]]).map(([m, v]) => dinero(v, m)).join(" + ");
}

/* ── Estados ─────────────────────────────────────────────────────────── */

export const ESTADOS_COTIZACION = ["Borrador", "Enviada", "Aceptada", "Rechazada", "Vencida", "Convertida", "Anulada"];
export const ESTADOS_FACTURA = ["Borrador", "Enviada", "Parcialmente pagada", "Pagada", "Vencida", "Acreditada", "Anulada"];

/** Los que alguien puede poner a mano. Los demás salen de las fechas, los pagos o la conversión. */
export const COTIZACION_A_MANO = ["Borrador", "Enviada", "Aceptada", "Rechazada"];
export const FACTURA_A_MANO = ["Borrador", "Enviada"];

export const COLOR_ESTADO: Record<string, string> = {
  Borrador: "bg-gray-100 text-gray-600 border-gray-200",
  Enviada: "bg-blue-100 text-blue-700 border-blue-200",
  Aceptada: "bg-green-100 text-green-700 border-green-200",
  Rechazada: "bg-red-100 text-red-700 border-red-200",
  "Parcialmente pagada": "bg-amber-100 text-amber-700 border-amber-200",
  Pagada: "bg-green-100 text-green-700 border-green-200",
  /* Una nota crédito la dejó en cero. */
  Acreditada: "bg-purple-100 text-purple-700 border-purple-200",
  Vencida: "bg-orange-100 text-orange-700 border-orange-200",
  Convertida: "bg-purple-100 text-purple-700 border-purple-200",
  Anulada: "bg-gray-100 text-gray-600 border-gray-200",
};

/**
 * «Vencida» no se guarda: la dice la fecha. Guardarla obligaría a acordarse de ponerla cada
 * mañana y de quitarla al ampliar el plazo.
 */
function alDia(estado: string, vence: string | null | undefined, abiertos: string[]): string {
  const real = estado === "Vencida" ? abiertos[0] : estado;
  return abiertos.includes(real) && vence && vence.slice(0, 10) < hoy() ? "Vencida" : real;
}

export const estadoCotizacion = (q: { status: string; expiry_date?: string | null }) =>
  alDia(q.status, q.expiry_date, ["Enviada"]);

export const estadoFactura = (f: { status: string; due_date?: string | null }) =>
  alDia(f.status, f.due_date, ["Enviada", "Parcialmente pagada"]);

/** Diferencias menores a esto son redondeos de los impuestos, no plata que falte. */
export const REDONDEO = 1;

/**
 * Cómo se le dice a cada estado en pantalla. En una factura que nos llega, «Enviada» quiere
 * decir que hay que pagarla.
 */
export function verEstado(estado: string, recibida = false): string {
  if (estado === "Convertida") return "Facturada";
  return recibida && estado === "Enviada" ? "Por pagar" : estado;
}

/* ── Edades de la cartera ────────────────────────────────────────────── */

/** Los tramos de siempre: cuánto lleva vencido lo que falta por pagar. */
export const EDADES = ["Por vencer", "1 a 30 días", "31 a 60 días", "61 a 90 días", "Más de 90 días"];

/** En qué tramo cae una factura, según los días que faltan (o que lleva de vencida, en negativo). */
export const edad = (dias: number) => (dias >= 0 ? 0 : dias >= -30 ? 1 : dias >= -60 ? 2 : dias >= -90 ? 3 : 4);

/* ── Movimientos ─────────────────────────────────────────────────────── */

export const TIPOS_MOVIMIENTO = ["Ingreso", "Egreso", "Traslado"];
export const ESTADOS_MOVIMIENTO = ["Completado", "Pendiente"];

/** Con esto se reconoce el ingreso o egreso que nació del pago de una factura. */
export const DE_UN_PAGO = "invoice_payment";

/* ── Calendario ──────────────────────────────────────────────────────── */

export const PRIORIDADES = ["Alta", "Media", "Baja"];

export const REPETICIONES: Record<string, string> = {
  none: "No se repite",
  weekly: "Cada semana",
  monthly: "Cada mes",
  yearly: "Cada año",
};

/**
 * Si un evento cae en un día, contando sus repeticiones. El del 31, en un mes corto, cae en
 * el último: un pago de fin de mes no se puede saltar febrero.
 */
export function caeEn(e: { date: string; recurrence?: string | null }, dia: string): boolean {
  const inicio = e.date.slice(0, 10);
  if (dia <= inicio || !e.recurrence || e.recurrence === "none") return dia === inicio;
  if (e.recurrence === "weekly") return Math.round((Date.parse(dia) - Date.parse(inicio)) / 86_400_000) % 7 === 0;
  if (e.recurrence === "yearly" && dia.slice(5, 7) !== inicio.slice(5, 7)) return false;
  const finDeMes = new Date(Date.UTC(Number(dia.slice(0, 4)), Number(dia.slice(5, 7)), 0)).getUTCDate();
  return Number(dia.slice(8)) === Math.min(Number(inicio.slice(8)), finDeMes);
}
