import type { CotizacionDeLead } from "@voltac/core/accounting/leads";
import { diaDe, diasHasta, esDia, hoy, verDia } from "@voltac/core/fechas";
import { ETAPAS, cerrada, etapaDe } from "@voltac/core/prospectos/etapas";

export interface Nota {
  id: number;
  content: string;
  author: string;
  isSystem: number;
  createdAt: string;
}

export interface Lead {
  id: number;
  fullName: string;
  phone: string | null;
  email: string | null;
  company: string | null;
  budget: string | null;
  requirement: string | null;
  message: string | null;
  projectType: string | null;
  stage: string;
  status: string;
  priority: string;
  assignedTo: string | null;
  followUpDate: string | null;
  source: string | null;
  createdAt: string;
  closedAt: string | null;
  lostReason: string | null;
  filePath: string | null;
  /* Lo que se pregunta para un sistema solar. En Systems van vacíos. */
  modality?: string | null;
  consumption?: number | null;
  consumoPicoKwh?: number | null;
  installType?: string | null;
  location?: string | null;
  address?: string | null;
  objective?: string | null;
  gridType?: string | null;
  notes: Nota[];
  cotizaciones: CotizacionDeLead[];
}

/** Con qué nombre se muestra lo que la página de Energy guarda en clave. */
export const SOLAR = {
  modality: { contacto: "Escribió por el formulario de contacto", investment: "Quiere invertir en proyectos solares", express: "Exprés, con su factura", manual: "Con su consumo", detailed: "Detallada", detallada: "Detallada" },
  installType: { Residencial: "Vivienda", Empresa: "Empresa u oficina", Hotel: "Hotel", Tienda: "Tienda o local", Industria: "Industria" },
  objective: { Autoconsumo: "Pagar menos en la factura", Inyeccion: "Vender lo que sobre", Aislado: "Tener energía sin red", Hibrido: "Respaldo con baterías" },
  gridType: { Monofasica: "Monofásica, 2 hilos", Bifasica: "Bifásica, 3 hilos", Trifasica: "Trifásica", No_se: "No está seguro" },
} as const satisfies Record<string, Record<string, string>>;
export const verSolar = (campo: keyof typeof SOLAR, valor?: string | null) => (SOLAR[campo] as Record<string, string>)[valor ?? ""] ?? valor ?? "";

/** Cómo llegó, cuando no fue por la página. */
export const ORIGENES = ["Referido", "WhatsApp", "Llamada", "Redes sociales", "Evento", "Otro"];

export const COLOR_ETAPA: Record<string, string> = {
  "Nuevo Prospecto": "bg-blue-100 text-blue-700 border-blue-200",
  Contactado: "bg-gray-100 text-gray-600 border-gray-200",
  "En análisis": "bg-amber-100 text-amber-700 border-amber-200",
  "Reunión Agendada": "bg-purple-100 text-purple-700 border-purple-200",
  "Cotización Enviada": "bg-orange-100 text-orange-700 border-orange-200",
  Negociación: "bg-orange-100 text-orange-700 border-orange-200",
  Ganado: "bg-green-100 text-green-700 border-green-200",
  Perdido: "bg-red-100 text-red-700 border-red-200",
};

export const correoDe = (l: Lead) => (l.email?.includes("@") ? l.email : "");

export const abierto = (l: Lead) => !cerrada(l.stage);
export const sinContactar = (l: Pick<Lead, "stage">) => etapaDe(l.stage) === ETAPAS[0];
/** Le toca seguimiento hoy, o le tocaba antes. */
export const toca = (l: Pick<Lead, "stage" | "followUpDate">) => !cerrada(l.stage) && esDia(l.followUpDate) && diasHasta(l.followUpDate) <= 0;
export const cotizado = (l: Lead) => ["Cotización Enviada", "Negociación"].includes(etapaDe(l.stage));

/** Una semana sin que pase nada y sin fecha para retomarlo: así se enfría un lead. */
const QUIETO = 7;
const hace = (dias: number) => (dias === 1 ? "hace 1 día" : `hace ${dias} días`);

/** Lo que más importa de un lead abierto ahora mismo, y si ya es tarde. */
export function pendiente(l: Lead): { texto: string; urge: boolean } | null {
  if (!abierto(l)) return null;
  if (esDia(l.followUpDate)) {
    const dias = diasHasta(l.followUpDate);
    const que = etapaDe(l.stage) === "Reunión Agendada" ? "Reunión" : "Seguimiento";
    if (dias < 0) return { texto: `${que} de ${hace(-dias)}`, urge: true };
    return { texto: `${que} ${dias === 0 ? "hoy" : dias === 1 ? "mañana" : `el ${verDia(l.followUpDate, { day: "numeric", month: "short" })}`}`, urge: dias === 0 };
  }
  const quieto = -diasHasta(diaDe(l.notes[0]?.createdAt ?? l.createdAt));
  if (sinContactar(l)) return { texto: quieto > 0 ? `Sin contactar desde ${hace(quieto)}` : "Llegó hoy, sin contactar", urge: quieto > 0 };
  return quieto >= QUIETO ? { texto: `Sin novedad desde ${hace(quieto)}`, urge: true } : null;
}


const celda = (valor: unknown) => {
  const texto = String(valor ?? "").replace(/\s+/g, " ").trim();
  // Lo escribe cualquiera en la página: Excel ejecutaría como fórmula lo que empiece por «=».
  return `"${(/^[=+\-@]/.test(texto) ? `'${texto}` : texto).replace(/"/g, '""')}"`;
};

/** Un CSV que Excel en español abre con tildes y en columnas. */
export function descargarCSV(filas: unknown[][], nombre: string): void {
  const texto = `\uFEFF${filas.map((f) => f.map(celda).join(";")).join("\r\n")}`;
  const enlace = document.createElement("a");
  enlace.href = URL.createObjectURL(new Blob([texto], { type: "text/csv;charset=utf-8" }));
  enlace.download = `${nombre}-${hoy()}.csv`;
  enlace.click();
  window.setTimeout(() => URL.revokeObjectURL(enlace.href), 1000);
}
