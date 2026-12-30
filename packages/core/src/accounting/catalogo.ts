/** Qué informes hay y cómo son. Sin servidor: lo usa también la pantalla. */

export interface ColumnaInforme {
  id: string;
  titulo: string;
  tipo: "texto" | "plata" | "numero" | "fecha" | "pct";
  ancho: number;
}
/** Los campos con `_` dicen cómo se pinta la fila y no salen como columna. */
export type FilaInforme = Record<string, string | number | null | undefined> & {
  _tipo?: "titulo" | "subtotal" | "total";
  _nivel?: number;
  _enlace?: string;
};
export interface Informe {
  id: IdInforme;
  titulo: string;
  periodo: string;
  columnas: ColumnaInforme[];
  filas: FilaInforme[];
  notas: string[];
  cuadre?: { bien: boolean; texto: string };
  avisos: { texto: string; enlace?: string }[];
}

interface Definicion {
  nombre: string;
  que: string;
  /** `corte` mira una fecha; `rango`, un periodo; `hoy`, lo pendiente ahora. */
  tiempo: "corte" | "rango" | "hoy";
  /** Los que tienen títulos y totales por dentro no se filtran ni se reordenan. */
  fijo?: boolean;
}

export const GRUPOS = {
  "Estados financieros": ["resultados", "situacion", "flujo", "patrimonio"],
  "Cobrar y pagar": ["cobrar", "pagar", "proyeccion", "bancos"],
  "Ventas y gastos": ["ventas", "clientes", "compras", "proveedores", "cotizaciones", "movimientos"],
  "Para el contador": ["iva", "retenciones", "prueba", "diario", "auxiliar", "terceros"],
} as const;

export type IdInforme = (typeof GRUPOS)[keyof typeof GRUPOS][number];

export const INFORMES: Record<IdInforme, Definicion> = {
  resultados: { nombre: "Estado de resultados", que: "Si la empresa ganó o perdió: ventas menos costos y gastos.", tiempo: "rango", fijo: true },
  situacion: { nombre: "Balance general", que: "Lo que tiene la empresa, lo que debe y lo que es suyo en una fecha. También se llama estado de situación financiera.", tiempo: "corte", fijo: true },
  flujo: { nombre: "Flujo de efectivo", que: "De dónde vino la plata y en qué se fue.", tiempo: "rango", fijo: true },
  patrimonio: { nombre: "Cambios en el patrimonio", que: "Aportes, utilidades y cómo cambió lo que es de los socios.", tiempo: "rango", fijo: true },
  cobrar: { nombre: "Cartera por cobrar", que: "Qué cliente debe, cuánto y desde cuándo.", tiempo: "hoy" },
  pagar: { nombre: "Cuentas por pagar", que: "A quién se le debe y cuándo vence.", tiempo: "hoy" },
  proyeccion: { nombre: "Proyección de caja", que: "Cuánta plata habría cada semana de los próximos tres meses.", tiempo: "hoy", fijo: true },
  bancos: { nombre: "Saldos de caja y bancos", que: "Con cuánto empezó y terminó cada cuenta.", tiempo: "rango", fijo: true },
  ventas: { nombre: "Ventas", que: "Cada factura emitida con su IVA, retenciones y saldo.", tiempo: "rango" },
  clientes: { nombre: "Ventas por cliente", que: "Quién compra más y qué parte representa.", tiempo: "rango" },
  compras: { nombre: "Compras y gastos facturados", que: "Cada factura recibida con su categoría.", tiempo: "rango" },
  proveedores: { nombre: "Compras por proveedor", que: "A quién se le compra más.", tiempo: "rango" },
  cotizaciones: { nombre: "Cotizaciones", que: "Lo que se ofreció, cómo va y qué parte se facturó.", tiempo: "rango" },
  movimientos: { nombre: "Movimientos de caja y bancos", que: "Cada entrada y salida con su categoría.", tiempo: "rango" },
  iva: { nombre: "IVA", que: "El que cobraste y el que pagaste, factura por factura.", tiempo: "rango" },
  retenciones: { nombre: "Retenciones", que: "Las que te hicieron y las que hiciste, con base y tarifa.", tiempo: "rango" },
  prueba: { nombre: "Balance de prueba", que: "Saldo inicial, débitos, créditos y saldo final de cada cuenta.", tiempo: "rango", fijo: true },
  diario: { nombre: "Libro diario", que: "Todos los asientos, en orden de fecha.", tiempo: "rango" },
  auxiliar: { nombre: "Auxiliar por cuenta", que: "El detalle de una cuenta y su saldo después de cada movimiento.", tiempo: "rango" },
  terceros: { nombre: "Saldos por tercero", que: "Lo pagado y recibido de cada NIT por cuenta; base de la exógena.", tiempo: "rango" },
};
export const esInforme = (id: unknown): id is IdInforme => typeof id === "string" && Object.hasOwn(INFORMES, id);

/** Cómo dejó alguien un informe para volverlo a abrir. */
export interface Vista {
  id: number;
  nombre: string;
  informe: IdInforme;
  ajustes: AjustesVista;
}
export interface AjustesVista {
  periodo?: string;
  columnas?: string[];
  filtros?: Record<string, string>;
  agrupar?: string;
  orden?: string;
  baja?: boolean;
}
