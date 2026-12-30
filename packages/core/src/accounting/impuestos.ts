/**
 * Lo que dice la norma colombiana sobre retenciones, en datos y no en código regado.
 *
 * Son sugerencias: cada valor se puede corregir en la factura, y las tarifas y la UVT se
 * editan en Contabilidad → Configuración cuando la DIAN las cambie. No depende del servidor.
 */

/** Resoluciones de la DIAN: 000193 de 2024, 000238 de 2025 y 000045 de 2026. */
export const UVT: Record<string, number> = { "2025": 49_799, "2026": 52_374, "2027": 55_673 };

export type ClaseRetencion = "renta" | "iva" | "ica";
export interface Retencion {
  clase: ClaseRetencion;
  concepto: string;
  base: number;
  /** En porcentaje; la de ICA también (9,66 por mil es 0,966). */
  tarifa: number;
  valor: number;
}
export const CLASES_RETENCION: Record<ClaseRetencion, string> = { renta: "Retención en la fuente", iva: "ReteIVA", ica: "ReteICA" };

export interface Concepto {
  id: string;
  nombre: string;
  /** A quien declara renta: toda empresa y la persona natural obligada. */
  tarifa: number;
  noDeclara: number;
  /** Desde cuántas UVT se retiene. */
  base: number;
  /** La cuenta del PUC donde queda lo que retenemos. */
  cuenta: string;
}

/** Decreto 572 de 2025, vigente otra vez desde julio de 2026. */
export const CONCEPTOS: Concepto[] = [
  { id: "software", nombre: "Software: licencias, desarrollo y páginas web", tarifa: 3.5, noDeclara: 3.5, base: 0, cuenta: "236525" },
  { id: "servicios", nombre: "Servicios en general", tarifa: 4, noDeclara: 6, base: 2, cuenta: "236525" },
  { id: "honorarios", nombre: "Honorarios y consultoría", tarifa: 11, noDeclara: 10, base: 0, cuenta: "236515" },
  { id: "compras", nombre: "Compra de equipos y productos", tarifa: 2.5, noDeclara: 3.5, base: 10, cuenta: "236540" },
  { id: "obra", nombre: "Obra e instalación", tarifa: 2, noDeclara: 2, base: 10, cuenta: "236540" },
  { id: "arriendo", nombre: "Arriendo de inmuebles", tarifa: 3.5, noDeclara: 3.5, base: 10, cuenta: "236530" },
  { id: "arriendo_equipos", nombre: "Alquiler de equipos", tarifa: 4, noDeclara: 4, base: 0, cuenta: "236530" },
  { id: "transporte", nombre: "Transporte de carga", tarifa: 1, noDeclara: 1, base: 2, cuenta: "236525" },
  { id: "ninguna", nombre: "No aplica (servicios públicos, impuestos, bancos…)", tarifa: 0, noDeclara: 0, base: 0, cuenta: "236540" },
];

/** Lo que se puede cambiar sin tocar el código: `{ uvt: { 2028: … }, conceptos: { software: { tarifa, noDeclara, base } } }`. */
export interface TablaFiscal {
  uvt?: Record<string, number>;
  conceptos?: Record<string, Partial<Pick<Concepto, "tarifa" | "noDeclara" | "base">>>;
}
export const conceptosDe = (t?: TablaFiscal): Concepto[] => CONCEPTOS.map((c) => ({ ...c, ...t?.conceptos?.[c.id] }));

/** La UVT de un año; si todavía no está, la última que se conoce. */
export function uvtDe(ano: string | number, t?: TablaFiscal): { valor: number; ano: string; exacta: boolean } {
  const todas = { ...UVT, ...t?.uvt };
  const a = String(ano);
  if (todas[a]) return { valor: todas[a], ano: a, exacta: true };
  const orden = Object.keys(todas).sort();
  const cerca = orden.filter((x) => x <= a).at(-1) ?? orden[0];
  return { valor: todas[cerca], ano: cerca, exacta: false };
}

/* ── Quién es quién ante la DIAN ─────────────────────────────────────── */

/** Las responsabilidades de la casilla 53 del RUT que cambian una factura. */
export const RESPONSABILIDADES: Record<string, string> = {
  "05": "Impuesto de renta, régimen ordinario",
  "07": "Retención en la fuente",
  "09": "Retención de IVA",
  "13": "Gran contribuyente",
  "14": "Informante de exógena",
  "15": "Autorretenedor",
  "42": "Obligado a llevar contabilidad",
  "47": "Régimen simple (SIMPLE)",
  "48": "Responsable de IVA",
  "49": "No responsable de IVA",
  "52": "Facturador electrónico",
};
export const responsabilidades = (crudas: unknown): string[] => [...new Set(String(crudas ?? "").match(/\d{2}/g) ?? [])];

/** El dígito de verificación de un NIT. */
export function digito(nit: string): number | null {
  const n = nit.replace(/\D/g, "");
  if (n.length < 5 || n.length > 15) return null;
  const pesos = [3, 7, 13, 17, 19, 23, 29, 37, 41, 43, 47, 53, 59, 67, 71];
  const suma = [...n].reverse().reduce((s, d, i) => s + Number(d) * pesos[i], 0) % 11;
  return suma > 1 ? 11 - suma : suma;
}

export interface Perfil {
  persona?: string | null;
  responsabilidades?: string | null;
}
const tiene = (p: Perfil, r: string) => responsabilidades(p.responsabilidades).includes(r);
export const cobraIva = (p: Perfil) => tiene(p, "48") || !tiene(p, "49");

export interface Sugerencia {
  retenciones: Retencion[];
  /** Por qué sí o por qué no, en palabras. */
  porque: string[];
}
const aPeso = (n: number) => Math.round(n);

/**
 * Las retenciones que le tocan a una factura. En una emitida nos retiene el cliente; en una
 * recibida retenemos nosotros.
 */
export function sugerirRetenciones(
  f: { emitida: boolean; concepto: string; base: number; iva: number; fecha: string },
  empresa: Perfil,
  tercero: Perfil,
  tabla?: TablaFiscal,
): Sugerencia {
  const c = conceptosDe(tabla).find((x) => x.id === f.concepto);
  const porque: string[] = [];
  const retenciones: Retencion[] = [];
  if (!c || c.id === "ninguna" || !(f.base > 0)) return { retenciones, porque: ["Este concepto no lleva retención."] };
  const paga = f.emitida ? tercero : empresa;
  const cobra = f.emitida ? empresa : tercero;
  const quienPaga = f.emitida ? "El cliente" : "Tu empresa";
  const quienCobra = f.emitida ? "Tu empresa" : "El proveedor";
  const uvt = uvtDe(f.fecha.slice(0, 4), tabla);
  const minimo = c.base * uvt.valor;

  const agente = paga.persona === "juridica" || tiene(paga, "07");
  if (!paga.persona && !paga.responsabilidades) porque.push(`${quienPaga} no tiene datos tributarios: súbele el RUT para saber si retiene.`);
  else if (!agente) porque.push(`${quienPaga} es persona natural y no figura como agente de retención.`);
  else if (tiene(cobra, "15")) porque.push(`${quienCobra} es autorretenedor: no se le retiene renta.`);
  else if (tiene(cobra, "47")) porque.push(`${quienCobra} está en el régimen simple: no se le retiene renta.`);
  else if (f.base < minimo) porque.push(`La base no llega al mínimo de ${c.base} UVT (${minimo.toLocaleString("es-CO")}).`);
  else {
    const declara = cobra.persona !== "natural" || tiene(cobra, "05");
    const tarifa = declara ? c.tarifa : c.noDeclara;
    retenciones.push({ clase: "renta", concepto: c.nombre, base: f.base, tarifa, valor: aPeso((f.base * tarifa) / 100) });
    porque.push(`${quienPaga} retiene ${String(tarifa).replace(".", ",")}% por «${c.nombre}»${declara ? "" : ", tarifa para quien no declara renta"}.`);
  }
  if (f.iva > 0 && (tiene(paga, "13") || tiene(paga, "09"))) {
    if (tiene(cobra, "13")) porque.push("Entre grandes contribuyentes no hay ReteIVA.");
    else if (f.base >= minimo) {
      retenciones.push({ clase: "iva", concepto: "15% del IVA", base: f.iva, tarifa: 15, valor: aPeso(f.iva * 0.15) });
      porque.push(`${quienPaga} retiene el 15% del IVA.`);
    }
  }
  if (!uvt.exacta) porque.push(`Falta la UVT de ${f.fecha.slice(0, 4)}: usé la de ${uvt.ano}.`);
  return { retenciones, porque };
}

/** Lo que llega de un formulario, limpio. */
export function leerRetenciones(crudas: unknown): Retencion[] {
  const lista = typeof crudas === "string" ? (JSON.parse(crudas || "[]") as unknown) : crudas;
  if (!Array.isArray(lista)) return [];
  return lista
    .map((r) => ({
      clase: (["renta", "iva", "ica"].includes(r?.clase) ? r.clase : "renta") as ClaseRetencion,
      concepto: String(r?.concepto ?? "").slice(0, 120),
      base: Math.max(0, Number(r?.base) || 0),
      tarifa: Math.max(0, Number(r?.tarifa) || 0),
      valor: Math.max(0, Math.round((Number(r?.valor) || 0) * 100) / 100),
    }))
    .filter((r) => r.valor > 0);
}
export const sumaRetenciones = (r: Retencion[]) => Math.round(r.reduce((s, x) => s + x.valor, 0) * 100) / 100;

/* ── Notas crédito ───────────────────────────────────────────────────── */

/** Los motivos de la DIAN, con su código. */
export const MOTIVOS_NOTA: Record<string, string> = {
  "1": "Devolución de una parte",
  "2": "Anulación de la factura",
  "3": "Rebaja o descuento",
  "4": "Ajuste de precio",
  "5": "Descuento por pronto pago",
  "6": "Descuento por volumen",
};

/* ── Antes de la DIAN ────────────────────────────────────────────────── */

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Lo que le falta a una factura para poder emitirla electrónicamente. Vacío: está completa. */
export function faltaParaDian(f: { total: number; currency?: string }, cliente: any, empresa: any): string[] {
  const falta: string[] = [];
  if (!cliente?.document_number) falta.push("el NIT o la cédula del cliente");
  else if ((cliente.document_type || "NIT") === "NIT" && String(cliente.dv ?? "") === "") falta.push("el dígito de verificación del cliente");
  if (!cliente?.email) falta.push("el correo del cliente, a donde llega la factura");
  if (!cliente?.persona) falta.push("decir si el cliente es empresa o persona natural");
  if (!(f.total > 0)) falta.push("el valor");
  if (!empresa?.responsabilidades) falta.push("el RUT de tu empresa, en Configuración");
  if (!empresa?.resolucion) falta.push("la resolución de numeración de la DIAN, en Configuración");
  else if (empresa.resolucion_vence && empresa.resolucion_vence < new Date().toISOString().slice(0, 10)) falta.push("una resolución de numeración vigente");
  return falta;
}
/* eslint-enable @typescript-eslint/no-explicit-any */
