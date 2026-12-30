import ExcelJS from "exceljs";
import { esDia, hoy } from "../fechas";
import type { ColumnaInforme, FilaInforme } from "./catalogo";

/** Una hoja de Excel con la cara de los informes. */
export interface HojaInforme {
  titulo: string;
  periodo: string;
  empresa: string;
  columnas: ColumnaInforme[];
  filas: FilaInforme[];
  notas?: string[];
}

const FORMATO = { plata: "#,##0.00;[Red]-#,##0.00", numero: "#,##0.##", pct: '0.##"%"', fecha: "dd/mm/yyyy", texto: "" };

export async function excelDe(hojas: HojaInforme[], nombre: string): Promise<Response> {
  const libro = new ExcelJS.Workbook();
  const usados = new Set<string>();
  for (const h of hojas) {
    let n = h.titulo.replace(/[\\/?*[\]:]/g, " ").slice(0, 28);
    while (usados.has(n)) n += "·";
    usados.add(n);
    const hoja = libro.addWorksheet(n, { views: [{ state: "frozen", ySplit: 5 }] });
    h.columnas.forEach((c, i) => (hoja.getColumn(i + 1).width = c.ancho));
    hoja.addRow([h.empresa]).font = { bold: true, size: 13 };
    hoja.addRow([h.titulo]).font = { bold: true, size: 12 };
    hoja.addRow([h.periodo]).font = { color: { argb: "FF565D5A" } };
    hoja.addRow([]);
    const titulos = hoja.addRow(h.columnas.map((c) => c.titulo));
    titulos.height = 22;
    titulos.eachCell((c, i) => {
      c.font = { bold: true, color: { argb: "FFFFFFFF" } };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF12132B" } };
      c.alignment = { vertical: "middle", horizontal: ["texto", "fecha"].includes(h.columnas[i - 1].tipo) ? "left" : "right" };
    });
    for (const f of h.filas) {
      const fila = hoja.addRow(
        h.columnas.map((c) => {
          const v = f[c.id];
          if (v === null || v === undefined || v === "") return null;
          if (c.tipo === "fecha") return esDia(v) ? new Date(`${String(v).slice(0, 10)}T00:00:00Z`) : v;
          return c.tipo === "texto" ? String(v) : Number(v);
        }),
      );
      h.columnas.forEach((c, i) => {
        const celda = fila.getCell(i + 1);
        if (FORMATO[c.tipo]) celda.numFmt = FORMATO[c.tipo];
        if (f._nivel && c.id === "nombre") celda.alignment = { indent: f._nivel };
        if (f._tipo) celda.font = { bold: true };
        if (f._tipo === "total") celda.border = { top: { style: "thin" }, bottom: { style: "double" } };
        else if (f._tipo === "subtotal") celda.border = { top: { style: "thin" } };
      });
    }
    for (const nota of h.notas ?? []) hoja.addRow([nota]).font = { italic: true, color: { argb: "FF565D5A" } };
    if (h.filas.length && !h.filas.some((f) => f._tipo)) hoja.autoFilter = { from: { row: 5, column: 1 }, to: { row: 5, column: h.columnas.length } };
    hoja.pageSetup = { orientation: h.columnas.length > 5 ? "landscape" : "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
  }
  return new Response(new Uint8Array((await libro.xlsx.writeBuffer()) as ArrayBuffer), {
    headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="${archivoDe(nombre)}-${hoy()}.xlsx"` },
  });
}
export const archivoDe = (n: string) => n.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w-]+/g, "-").toLowerCase();
