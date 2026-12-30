import { hoy } from "../fechas";
import { llano } from "../texto";
import type { AjustesVista, ColumnaInforme, FilaInforme, Informe } from "./catalogo";

/** Un informe con las columnas, los filtros, los grupos y el orden que alguien eligió. */

type Rangos = Record<string, { desde: string; hasta: string }>;

/** En un texto, `=valor` es exacto; en una cifra, el mínimo; en una fecha, un periodo o «vencido». */
function pasa(c: ColumnaInforme, v: FilaInforme[string], filtro: string, rangos: Rangos): boolean {
  if (!filtro) return true;
  if (c.tipo === "texto") return filtro.startsWith("=") ? String(v ?? "") === filtro.slice(1) : llano(String(v ?? "")).includes(llano(filtro));
  if (c.tipo === "fecha") {
    const f = String(v ?? "");
    if (filtro === "pasadas") return !!f && f < hoy();
    const r = rangos[filtro];
    return !r || (!!f && (!r.desde || f >= r.desde) && (!r.hasta || f <= r.hasta));
  }
  return Math.abs(Number(v) || 0) >= Number(filtro);
}

const suma = (filas: FilaInforme[], id: string) => Math.round(filas.reduce((s, f) => s + (Number(f[id]) || 0), 0) * 100) / 100;

/** Las columnas que se pueden sumar: un saldo corrido o un porcentaje, no. */
const sumables = (i: Informe) => i.columnas.filter((c) => (c.tipo === "plata" && !(i.id === "auxiliar" && c.id === "saldo") && !(i.id === "retenciones" && c.id === "base")) || c.id === "cuantas");

export function aplicarVista(i: Informe, a: AjustesVista, fijo: boolean, rangos: Rangos): { columnas: ColumnaInforme[]; filas: FilaInforme[]; cuantas: number } {
  const elegidas = a.columnas?.length ? i.columnas.filter((c) => a.columnas!.includes(c.id)) : i.columnas;
  const columnas = elegidas.length ? elegidas : i.columnas;
  if (fijo) return { columnas, filas: i.filas, cuantas: i.filas.length };

  let filas = i.filas.filter((f) => i.columnas.every((c) => pasa(c, f[c.id], a.filtros?.[c.id] ?? "", rangos)));
  const orden = i.columnas.find((c) => c.id === a.orden);
  if (orden) {
    const signo = a.baja ? -1 : 1;
    filas = [...filas].sort((x, y) => signo * (["texto", "fecha"].includes(orden.tipo) ? String(x[orden.id] ?? "").localeCompare(String(y[orden.id] ?? ""), "es", { numeric: true }) : (Number(x[orden.id]) || 0) - (Number(y[orden.id]) || 0)));
  }
  const cuantas = filas.length;
  const cifras = sumables(i);
  const primera = columnas[0].id;
  // Pesos y dólares no se suman: un total por moneda.
  const totales = (de: FilaInforme[], texto: string, tipo: "subtotal" | "total"): FilaInforme[] => {
    if (!cifras.length || !de.length) return [];
    const monedas = [...new Set(de.map((f) => String(f.moneda ?? "")))];
    return monedas.map((m) => {
      const suyas = de.filter((f) => String(f.moneda ?? "") === m);
      return { ...Object.fromEntries(cifras.map((c) => [c.id, suma(suyas, c.id)])), ...(m ? { moneda: m } : {}), [primera]: monedas.length > 1 && primera !== "moneda" ? `${texto} en ${m}` : texto, _tipo: tipo };
    });
  };
  const grupo = i.columnas.find((c) => c.id === a.agrupar);
  let salida = filas;
  if (grupo) {
    const por = new Map<string, FilaInforme[]>();
    for (const f of filas) {
      const k = String(f[grupo.id] || "Sin dato");
      por.set(k, [...(por.get(k) ?? []), f]);
    }
    salida = [...por].flatMap(([k, suyas]) => [{ [primera]: `${k} (${suyas.length})`, _tipo: "titulo" as const }, ...suyas, ...totales(suyas, `Subtotal ${k}`, "subtotal")]);
  }
  return { columnas, filas: [...salida, ...totales(filas, "Total", "total")], cuantas };
}
