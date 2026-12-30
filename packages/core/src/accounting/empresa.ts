import { getDB } from "../db";
import { verticalConfig } from "../vertical";
import type { TablaFiscal } from "./impuestos";

/**
 * Los datos de la empresa que salen impresos en cotizaciones y facturas.
 *
 * El nombre, el NIT y la dirección web vienen de la marca. Lo que cambia con el tiempo —a
 * dónde escribir, a qué cuenta pagar— se edita en Contabilidad → Configuración, para que
 * mudarse de oficina no obligue a tocar el código.
 */
export interface AjustesEmpresa {
  correo: string;
  telefono: string;
  direccion: string;
  condiciones_cotizacion: string;
  condiciones_factura: string;
  /** Días que tiene un cliente para pagar, si no se acuerda otra cosa. */
  plazo_factura: string;
  /** Lo que dice el RUT de la empresa: con esto se sabe qué IVA cobra y qué le retienen. */
  persona: string;
  responsabilidades: string;
  ciiu: string;
  ciudad: string;
  municipio: string;
  /** La autorización de numeración de la DIAN. */
  resolucion: string;
  resolucion_prefijo: string;
  resolucion_desde: string;
  resolucion_hasta: string;
  resolucion_inicio: string;
  resolucion_vence: string;
  /** Quienes firman los estados financieros. */
  representante: string;
  representante_documento: string;
  contador: string;
  contador_tarjeta: string;
  /** A dónde consignar; sale en las propuestas. */
  cuenta_pago: string;
  /** La UVT y las tarifas que se hayan cambiado, en JSON. Ver `TablaFiscal`. */
  tabla_fiscal: string;
  /** Las tarjetas del resumen, en JSON. */
  tablero: string;
}

export interface Empresa extends AjustesEmpresa {
  nombre: string;
  razon: string;
  nit: string;
  web: string;
  /** Hasta qué día está cerrada la contabilidad. */
  cerrado_hasta?: string;
}

const PREDETERMINADOS: AjustesEmpresa = {
  correo: "contacto@voltac.com.co",
  telefono: "",
  direccion: "",
  condiciones_cotizacion: "",
  condiciones_factura: "",
  plazo_factura: "30",
  persona: "juridica",
  responsabilidades: "",
  ciiu: "",
  ciudad: "",
  municipio: "",
  resolucion: "",
  resolucion_prefijo: "",
  resolucion_desde: "",
  resolucion_hasta: "",
  resolucion_inicio: "",
  resolucion_vence: "",
  representante: "",
  representante_documento: "",
  contador: "",
  contador_tarjeta: "",
  cuenta_pago: "",
  tabla_fiscal: "",
  tablero: "",
};

export function tablaDe(e: Pick<AjustesEmpresa, "tabla_fiscal">): TablaFiscal {
  try {
    return JSON.parse(e.tabla_fiscal || "{}") as TablaFiscal;
  } catch {
    return {};
  }
}

export const CAMPOS_EMPRESA = Object.keys(PREDETERMINADOS) as (keyof AjustesEmpresa)[];

export async function leerEmpresa(): Promise<Empresa> {
  const db = await getDB();
  const filas = await db.all<{ clave: string; valor: string }[]>("SELECT clave, valor FROM acc_ajustes");
  const guardados = Object.fromEntries(filas.map((f) => [f.clave, f.valor]));
  const { name, legalName, nit, domain } = verticalConfig();
  return {
    ...PREDETERMINADOS,
    ...guardados,
    nombre: name,
    razon: legalName,
    nit,
    web: domain.replace(/^https?:\/\//, ""),
  };
}
