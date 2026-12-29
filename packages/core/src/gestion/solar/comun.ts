import type { Renglon } from "@voltac/core/accounting/comun";

/** Lo propio de una instalación fotovoltaica. Sin servidor: lo usa también la pantalla. */

export const GRUPOS = {
  paneles: "Paneles solares",
  inversor: "Inversor",
  baterias: "Baterías",
  estructura: "Estructura de montaje",
  electrico: "Cableado y protecciones",
  otros: "Otros materiales",
} as const;
export type Grupo = keyof typeof GRUPOS;

export const ESTADOS_MATERIAL = { por_comprar: "Por comprar", pedido: "Pedido", recibido: "Recibido", instalado: "Instalado" } as const;
export type EstadoMaterial = keyof typeof ESTADOS_MATERIAL;
export const UNIDADES = ["und", "m", "par", "juego", "rollo", "global"];

export const ESTADOS_TRAMITE = { pendiente: "Pendiente", preparando: "En preparación", radicado: "Radicado", aprobado: "Aprobado", devuelto: "Devuelto", no_aplica: "No aplica" } as const;
export type EstadoTramite = keyof typeof ESTADOS_TRAMITE;

export const COLOR_SOLAR: Record<string, string> = {
  por_comprar: "bg-red-100 text-red-700 border-red-200",
  pedido: "bg-amber-100 text-amber-700 border-amber-200",
  recibido: "bg-blue-100 text-blue-700 border-blue-200",
  instalado: "bg-green-100 text-green-700 border-green-200",
  pendiente: "bg-gray-100 text-gray-600 border-gray-200",
  preparando: "bg-amber-100 text-amber-700 border-amber-200",
  radicado: "bg-blue-100 text-blue-700 border-blue-200",
  aprobado: "bg-green-100 text-green-700 border-green-200",
  devuelto: "bg-red-100 text-red-700 border-red-200",
  no_aplica: "bg-gray-100 text-gray-600 border-gray-200",
};

export interface Ficha {
  gestion_id: number;
  lead_id: number | null;
  estudio_id: number | null;
  direccion: string;
  municipio: string;
  operador: string;
  /** El número de cuenta o NIC de la factura de energía: lo pide el operador de red. */
  cuenta: string;
  acometida: string;
  techo: string;
  consumo_kwh: number;
  potencia_kwp: number;
  paneles: number;
  panel_wp: number;
  generacion_kwh: number;
  area_m2: number;
  bateria_kwh: number;
  inversor: string;
  estructura: string;
  monitoreo: string;
  garantia_meses: number;
  /** Lo que cuesta hacerlo, además de los materiales. */
  mano_obra: number;
  ingenieria: number;
  transporte: number;
  imprevistos_pct: number;
  utilidad_pct: number;
  /** Lo que el estudio calculó con precios de referencia. No es un precio de Voltac. */
  estimado: number;
}

export interface Material {
  id: number;
  gestion_id: number;
  grupo: Grupo;
  nombre: string;
  referencia: string;
  cantidad: number;
  unidad: string;
  costo: number;
  tax_id: string;
  proveedor_id: number | null;
  proveedor: string | null;
  estado: EstadoMaterial;
  llega: string | null;
  nota: string;
}

export interface Tramite {
  id: number;
  gestion_id: number;
  clave: string;
  nombre: string;
  ante: string;
  estado: EstadoTramite;
  radicado: string;
  radicado_en: string | null;
  limite: string | null;
  enlace: string;
  nota: string;
}

export interface CotizacionDelProyecto {
  id: number;
  number: string;
  status: string;
  total: number;
  currency: string;
  issue_date: string;
  expiry_date: string;
}

/** Los hitos que se cumplen solos cuando pasa lo que dicen. Van con el mismo nombre en el cronograma. */
export const HITO = {
  cotizacion: "Cotización aprobada",
  materiales: "Materiales completos en bodega",
  conexion: "Conexión aprobada por el operador de red",
  retie: "Dictamen RETIE favorable",
  medidor: "Medidor bidireccional instalado",
} as const;

type TramiteInicial = Pick<Tramite, "clave" | "nombre" | "ante" | "nota">;
const CONEXION: TramiteInicial = { clave: "conexion", nombre: "Solicitud de conexión", ante: "Operador de red", nota: "Se rige por la Resolución CREG 174 de 2021. Cada operador tiene su formulario y sus plazos." };
const RETIE: TramiteInicial = { clave: "retie", nombre: "Inspección y dictamen RETIE", ante: "Organismo de inspección", nota: "Confirma con el inspector si por la potencia basta la declaración de cumplimiento." };
const MEDIDOR: TramiteInicial = { clave: "medidor", nombre: "Medidor bidireccional", ante: "Operador de red", nota: "Con él se registran los excedentes que se entregan a la red." };
const UPME: TramiteInicial = { clave: "upme", nombre: "Certificado de incentivos tributarios", ante: "UPME", nota: "Solo si el cliente va a usar los beneficios de la Ley 1715. Si no, márcalo como «No aplica»." };
const PERMISO: TramiteInicial = { clave: "permiso", nombre: "Permiso para usar la cubierta", ante: "Administración o dueño del predio", nota: "En edificios, conjuntos y locales arrendados." };
export const TRAMITES: Record<string, TramiteInicial[]> = {
  fv_red: [PERMISO, CONEXION, UPME, RETIE, MEDIDOR],
  fv_hibrido: [PERMISO, CONEXION, UPME, RETIE, MEDIDOR],
  fv_aislado: [UPME, RETIE],
  fv_mantenimiento: [],
};

type MaterialInicial = Pick<Material, "grupo" | "nombre" | "cantidad" | "unidad">;
/** Con qué arranca la lista de materiales. Las cantidades «global» se detallan al diseñar. */
export function materialesDe(tipo: string, f: Pick<Ficha, "paneles" | "panel_wp" | "potencia_kwp" | "bateria_kwh">): MaterialInicial[] {
  if (tipo === "fv_mantenimiento") return [];
  const conRed = tipo !== "fv_aislado";
  const conBateria = tipo !== "fv_red";
  const kw = f.potencia_kwp ? ` para ${f.potencia_kwp.toLocaleString("es-CO")} kWp` : "";
  return [
    { grupo: "paneles", nombre: f.panel_wp ? `Panel solar de ${f.panel_wp} W` : "Panel solar", cantidad: f.paneles, unidad: "und" },
    { grupo: "inversor", nombre: `Inversor ${tipo === "fv_red" ? "de conexión a red" : tipo === "fv_hibrido" ? "híbrido" : "aislado"}${kw}`, cantidad: 1, unidad: "und" },
    ...(conBateria ? [{ grupo: "baterias" as const, nombre: f.bateria_kwh ? `Banco de baterías de ${f.bateria_kwh.toLocaleString("es-CO")} kWh` : "Banco de baterías", cantidad: 1, unidad: "global" }] : []),
    { grupo: "estructura", nombre: f.paneles ? `Estructura para ${f.paneles} paneles` : "Estructura de montaje", cantidad: 1, unidad: "juego" },
    { grupo: "electrico", nombre: "Cable solar", cantidad: 1, unidad: "global" },
    { grupo: "electrico", nombre: "Conectores MC4", cantidad: 1, unidad: "global" },
    { grupo: "electrico", nombre: "Tablero y protecciones de corriente continua", cantidad: 1, unidad: "global" },
    { grupo: "electrico", nombre: "Tablero y protecciones de corriente alterna", cantidad: 1, unidad: "global" },
    { grupo: "electrico", nombre: "Puesta a tierra", cantidad: 1, unidad: "global" },
    { grupo: "electrico", nombre: "Tubería y accesorios", cantidad: 1, unidad: "global" },
    ...(conRed ? [{ grupo: "otros" as const, nombre: "Medidor bidireccional", cantidad: 1, unidad: "und" }] : []),
    { grupo: "otros", nombre: "Equipo de monitoreo", cantidad: 1, unidad: "und" },
  ];
}

/* ── De lo que cuesta a lo que se cobra ────────────────────────────────── */

const SERVICIOS = [
  ["mano_obra", "Instalación y mano de obra"],
  ["ingenieria", "Ingeniería, trámites y legalización"],
  ["transporte", "Transporte de equipos y personal"],
] as const;

export const costoDe = (m: Pick<Material, "cantidad" | "costo">) => m.cantidad * m.costo;

/** A cuánto se vende lo que cuesta `costo`: primero los imprevistos y sobre eso la utilidad. */
const venta = (costo: number, f: Ficha) => Math.round(costo * (1 + f.imprevistos_pct / 100) * (1 + f.utilidad_pct / 100));
const cifra = (n: number) => n.toLocaleString("es-CO", { maximumFractionDigits: 2 });

export function presupuesto(f: Ficha, materiales: Material[]) {
  const enMateriales = materiales.reduce((s, m) => s + costoDe(m), 0);
  const enServicios = SERVICIOS.reduce((s, [c]) => s + f[c], 0);
  const costo = enMateriales + enServicios;
  const imprevistos = (costo * f.imprevistos_pct) / 100;
  return {
    materiales: enMateriales,
    servicios: enServicios,
    costo,
    imprevistos,
    utilidad: ((costo + imprevistos) * f.utilidad_pct) / 100,
    /** Lo que ya se pidió, llegó o está puesto. */
    comprado: materiales.filter((m) => m.estado !== "por_comprar").reduce((s, m) => s + costoDe(m), 0),
    sinCosto: materiales.filter((m) => !m.costo || !m.cantidad),
  };
}

/**
 * Los renglones de la cotización.
 *
 * Por capítulos el cliente ve qué incluye y cuánto vale cada parte; detallada, cada material con
 * su precio. Un capítulo con dos impuestos distintos se parte en dos, porque el IVA va por renglón.
 */
export function renglonesDe(f: Ficha, materiales: Material[], detallada: boolean): Renglon[] {
  const con = (m: Material) => `${cifra(m.cantidad)} ${m.unidad} de ${m.nombre}${m.referencia ? `, ${m.referencia}` : ""}`;
  const filas: Renglon[] = [];
  if (detallada) {
    for (const m of materiales) filas.push({ description: [m.nombre, m.referencia].filter(Boolean).join(", ") + (m.unidad === "und" ? "" : ` (${m.unidad})`), quantity: m.cantidad, unit_price: venta(m.costo, f), discount_pct: 0, tax_id: m.tax_id });
  } else {
    for (const g of Object.keys(GRUPOS) as Grupo[]) {
      for (const tax of new Set(materiales.filter((m) => m.grupo === g).map((m) => m.tax_id))) {
        const suyos = materiales.filter((m) => m.grupo === g && m.tax_id === tax);
        filas.push({ description: `${GRUPOS[g]}: ${suyos.map((m) => (m.unidad === "global" ? m.nombre : con(m))).join("; ")}`, quantity: 1, unit_price: suyos.reduce((s, m) => s + venta(costoDe(m), f), 0), discount_pct: 0, tax_id: tax });
      }
    }
  }
  for (const [c, nombre] of SERVICIOS) if (f[c]) filas.push({ description: nombre, quantity: 1, unit_price: venta(f[c], f), discount_pct: 0, tax_id: "1" });
  return filas;
}
