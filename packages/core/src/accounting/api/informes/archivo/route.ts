import React from "react";
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import { getDB } from "../../../../db";
import { hoy, verDia } from "../../../../fechas";
import { archivoDe, excelDe, type HojaInforme } from "../../../archivos";
import { INFORMES, esInforme, type ColumnaInforme, type FilaInforme, type IdInforme } from "../../../catalogo";
import { leerEmpresa, tablaDe } from "../../../empresa";
import { armarInforme } from "../../../estados";
import { leerPeriodo } from "../../../informes";
import { leerLibro } from "../../../libro";
import { InformePDF } from "../../../pdf/InformePDF";
import { Aviso, archivoPDF, cuerpo, responder } from "../../../servidor";

const TIPOS = ["texto", "plata", "numero", "fecha", "pct"];

/**
 * Descarga lo que se está viendo: llegan las columnas y filas ya filtradas, y el archivo sale
 * igual a la pantalla.
 */
export const POST = responder("No se pudo armar el archivo.", async (req) => {
  const d = await cuerpo(req);
  if (!esInforme(d.id)) throw new Aviso("Ese informe no existe.", 404);
  if (!Array.isArray(d.columnas) || !Array.isArray(d.filas) || !d.columnas.length) throw new Aviso("No hay nada para descargar.");
  if (d.filas.length > 50_000) throw new Aviso("Son demasiadas filas. Elige un periodo más corto.");
  const empresa = await leerEmpresa();
  const hoja: HojaInforme = {
    titulo: String(d.titulo || INFORMES[d.id as IdInforme].nombre).slice(0, 120),
    periodo: String(d.periodo ?? "").slice(0, 200),
    empresa: `${empresa.razon} · NIT ${empresa.nit}`,
    columnas: (d.columnas as ColumnaInforme[]).slice(0, 30).map((c) => ({ id: String(c.id), titulo: String(c.titulo), tipo: TIPOS.includes(c.tipo) ? c.tipo : "texto", ancho: Math.min(60, Number(c.ancho) || 16) })),
    filas: d.filas as FilaInforme[],
    notas: Array.isArray(d.notas) ? d.notas.map(String).slice(0, 10) : [],
  };
  if (d.formato !== "pdf") return excelDe([hoja], hoja.titulo);
  if (hoja.filas.length > 2000) throw new Aviso("En PDF caben hasta 2.000 filas. Descárgalo en Excel o elige un periodo más corto.");
  const firmas = ["resultados", "situacion", "flujo", "patrimonio"].includes(d.id);
  const papel = React.createElement(InformePDF, { hoja, empresa, firmas });
  return archivoPDF(await renderToBuffer(papel as React.ReactElement<DocumentProps>), archivoDe(hoja.titulo));
});

/** Todo lo que pide un contador, en un solo Excel con una hoja por informe. */
const PAQUETE: IdInforme[] = ["resultados", "situacion", "flujo", "patrimonio", "prueba", "diario", "auxiliar", "ventas", "compras", "iva", "retenciones", "terceros", "cobrar", "pagar", "bancos", "movimientos"];

export const GET = responder("No se pudo armar el paquete.", async (req) => {
  const { desde, hasta } = leerPeriodo(new URL(req.url).searchParams);
  const [db, empresa] = [await getDB(), await leerEmpresa()];
  const tabla = tablaDe(empresa);
  const libro = await leerLibro(db, tabla);
  const hojas: HojaInforme[] = [];
  for (const id of PAQUETE) {
    const h = await armarInforme(db, id, { desde, hasta }, tabla, libro);
    const { nombre, tiempo } = INFORMES[id];
    hojas.push({ titulo: nombre, periodo: tiempo === "hoy" ? `Al ${verDia(hoy())}` : tiempo === "corte" ? `Al ${verDia(hasta)}` : `Del ${verDia(desde)} al ${verDia(hasta)}`, empresa: `${empresa.razon} · NIT ${empresa.nit}`, columnas: h.columnas, filas: h.filas, notas: [...(h.notas ?? []), ...(id === "resultados" ? libro.avisos.map((a) => a.texto) : [])] });
  }
  return excelDe(hojas, `contador ${desde} a ${hasta}`);
});
