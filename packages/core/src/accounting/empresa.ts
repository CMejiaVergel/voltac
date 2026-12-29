import { getDB } from "../db";
import { verticalConfig } from "../vertical";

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
}

export interface Empresa extends AjustesEmpresa {
  nombre: string;
  razon: string;
  nit: string;
  web: string;
}

const PREDETERMINADOS: AjustesEmpresa = {
  correo: "contacto@voltac.com.co",
  telefono: "",
  direccion: "",
  condiciones_cotizacion: "",
  condiciones_factura: "",
  plazo_factura: "30",
};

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
