import ExcelJS from "exceljs";
import { getDB } from "../../../db";
import { esDia, hoy, verDia, verMes } from "../../../fechas";
import { EDADES, estadoCotizacion, estadoFactura, verEstado } from "../../comun";
import { COBRADO, SALDO } from "../../ciclo";
import { informes, leerPeriodo } from "../../informes";
import { MOVIMIENTOS } from "../../movimientos";
import { Aviso, responder } from "../../servidor";

/* eslint-disable @typescript-eslint/no-explicit-any */
interface Hoja {
  nombre: string;
  /** Título, campo y ancho. El tipo se reconoce por el campo. */
  columnas: [string, string, number][];
  filas: any[];
}

const FECHAS = new Set(["date", "issue_date", "due_date", "expiry_date"]);
const PLATA = new Set(["amount", "total", "subtotal", "tax_total", "paid", "saldo", "retenido", "ingresos", "egresos", "queda", "cobrado", "valor"]);
const FORMATO: Record<string, string> = { COP: '"$"#,##0', USD: '"US$"#,##0.00', EUR: '"€"#,##0.00' };

async function libro(hojas: Hoja[], nombre: string): Promise<Response> {
  const archivo = new ExcelJS.Workbook();
  for (const h of hojas) {
    const hoja = archivo.addWorksheet(h.nombre, { views: [{ state: "frozen", ySplit: 1 }] });
    hoja.columns = h.columnas.map(([header, key, width]) => ({ header, key, width }));
    const titulos = hoja.getRow(1);
    titulos.font = { bold: true, color: { argb: "FFFFFFFF" } };
    titulos.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF12132B" } };
    titulos.height = 22;
    titulos.alignment = { vertical: "middle" };
    for (const fila of h.filas) {
      const puesta = hoja.addRow(
        Object.fromEntries(
          h.columnas.map(([, campo]) => {
            const v = fila[campo];
            // Fechas y números de verdad, para que Excel los pueda ordenar y sumar.
            return [campo, FECHAS.has(campo) && esDia(v) ? new Date(`${v.slice(0, 10)}T00:00:00Z`) : (v ?? "")];
          }),
        ),
      );
      h.columnas.forEach(([, campo], i) => {
        const celda = puesta.getCell(i + 1);
        if (FECHAS.has(campo)) celda.numFmt = "dd/mm/yyyy";
        if (PLATA.has(campo)) celda.numFmt = FORMATO[fila.currency] ?? FORMATO.COP;
      });
    }
    if (h.filas.length) hoja.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: h.columnas.length } };
  }
  return new Response(new Uint8Array((await archivo.xlsx.writeBuffer()) as ArrayBuffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${nombre}-${hoy()}.xlsx"`,
    },
  });
}

const FICHA: Hoja["columnas"] = [
  ["Nombre", "name", 32],
  ["Tipo de documento", "document_type", 18],
  ["Documento", "document_number", 18],
  ["Correo", "email", 28],
  ["Teléfono", "phone", 16],
  ["Dirección", "address", 34],
];

export const GET = responder("No se pudo armar el archivo.", async (req) => {
  const busca = new URL(req.url).searchParams;
  const tipo = busca.get("type") ?? "";
  const db = await getDB();
  // Sin fechas va todo: quien exporta sin filtrar quiere su lista completa.
  const desde = esDia(busca.get("desde")) ? busca.get("desde")! : "0000";
  const hasta = esDia(busca.get("hasta")) ? busca.get("hasta")! : "9999";

  switch (busca.get("entity") || "transactions") {
    case "transactions": {
      const filas = await db.all(
        `${MOVIMIENTOS} WHERE t.status != 'Anulado' AND substr(t.date, 1, 10) BETWEEN ? AND ? ${tipo ? "AND t.type = ?" : ""} ORDER BY t.date DESC, t.id DESC`,
        [desde, hasta, ...(tipo ? [tipo] : [])],
      );
      return libro(
        [
          {
            nombre: "Movimientos",
            columnas: [
              ["Fecha", "date", 12], ["Tipo", "type", 11], ["Concepto", "description", 44], ["Categoría", "account_name", 30],
              ["Medio de pago", "payment_method", 18], ["Valor", "amount", 16], ["Moneda", "currency", 10], ["Estado", "status", 13],
              ["Factura", "invoice_number", 16], ["Notas", "notes", 30],
            ],
            filas,
          },
        ],
        tipo ? `${tipo.toLowerCase()}s` : "movimientos",
      );
    }
    case "clients":
    case "suppliers": {
      const clientes = busca.get("entity") === "clients";
      const filas = await db.all(`SELECT * FROM ${clientes ? "acc_clients" : "acc_suppliers"} WHERE is_active = 1 ORDER BY name COLLATE NOCASE`);
      const propias: Hoja["columnas"] = clientes ? [["Régimen", "tax_regime", 22]] : [["Categoría", "category", 22], ["Cuenta bancaria", "bank_account", 28]];
      return libro(
        [{ nombre: clientes ? "Clientes" : "Proveedores", columnas: [...FICHA, ...propias, ["Notas", "notes", 34]], filas }],
        clientes ? "clientes" : "proveedores",
      );
    }
    case "invoices": {
      const recibidas = tipo === "received";
      const filas = await db.all(
        `SELECT i.*, CASE WHEN i.type = 'emitted' THEN c.name ELSE s.name END AS tercero, (${COBRADO} WHERE p.invoice_id = i.id) AS paid, ${SALDO} AS saldo
         FROM acc_invoices i
         LEFT JOIN acc_clients c ON i.type = 'emitted' AND i.third_party_id = c.id
         LEFT JOIN acc_suppliers s ON i.type = 'received' AND i.third_party_id = s.id
         WHERE i.status != 'Anulada' AND i.type = ? AND substr(i.issue_date, 1, 10) BETWEEN ? AND ? ORDER BY i.issue_date DESC, i.id DESC`,
        [recibidas ? "received" : "emitted", desde, hasta],
      );
      return libro(
        [
          {
            nombre: recibidas ? "Facturas recibidas" : "Facturas emitidas",
            columnas: [
              ["Número", "number", 18], [recibidas ? "Proveedor" : "Cliente", "tercero", 32], ["Emisión", "issue_date", 12], ["Vence", "due_date", 12],
              ["Subtotal", "subtotal", 16], ["IVA", "tax_total", 14], ["Total", "total", 16], ["Retenido", "retenido", 14], ["Pagado", "paid", 16], ["Saldo", "saldo", 16],
              ["Moneda", "currency", 10], ["Estado", "estado", 20],
            ],
            filas: filas.map((f) => {
              const cerrada = ["Pagada", "Acreditada"].includes(f.status);
              return { ...f, saldo: cerrada ? 0 : Math.max(0, f.saldo), estado: verEstado(estadoFactura(f), recibidas) };
            }),
          },
        ],
        recibidas ? "facturas-recibidas" : "facturas-emitidas",
      );
    }
    case "quotes": {
      const filas = await db.all(
        `SELECT q.*, c.name AS tercero FROM acc_quotes q LEFT JOIN acc_clients c ON c.id = q.client_id
         WHERE q.status != 'Anulada' AND substr(q.issue_date, 1, 10) BETWEEN ? AND ? ORDER BY q.issue_date DESC, q.id DESC`,
        [desde, hasta],
      );
      return libro(
        [
          {
            nombre: "Cotizaciones",
            columnas: [
              ["Número", "number", 18], ["Cliente", "tercero", 32], ["Emisión", "issue_date", 12], ["Vence", "expiry_date", 12],
              ["Subtotal", "subtotal", 16], ["IVA", "tax_total", 14], ["Total", "total", 16], ["Moneda", "currency", 10], ["Estado", "estado", 14],
            ],
            filas: filas.map((q) => ({ ...q, estado: verEstado(estadoCotizacion(q)) })),
          },
        ],
        "cotizaciones",
      );
    }
    case "reports": {
      const i = await informes(db, leerPeriodo(busca));
      const con = (filas: any[]) => filas.map((f) => ({ currency: i.moneda, ...f }));
      const cartera = (filas: any[], quien: string): Omit<Hoja, "nombre"> => ({
        columnas: [
          ["Factura", "number", 18], [quien, "tercero", 32], ["Emisión", "issue_date", 12], ["Vence", "due_date", 12],
          ["Días de vencida", "vencida", 16], ["Tramo", "edad", 18], ["Total", "total", 16], ["Saldo", "saldo", 16],
        ],
        filas: con(filas.map((f) => ({ ...f, vencida: Math.max(0, -f.dias), edad: EDADES[f.tramo] }))),
      });
      const { impuestos: x } = i;
      return libro(
        [
          {
            nombre: "Mes a mes",
            columnas: [["Mes", "mes", 14], ["Entró", "ingresos", 18], ["Salió", "egresos", 18], ["Quedó", "queda", 18]],
            filas: con(i.resultado.mensual.map((m) => ({ ...m, mes: verMes(m.mes), queda: m.ingresos - m.egresos }))),
          },
          {
            nombre: "Por categoría",
            columnas: [["Tipo", "type", 12], ["Código", "code", 10], ["Categoría", "name", 36], ["Movimientos", "cuantos", 14], ["Total", "total", 18]],
            filas: con(i.resultado.categorias),
          },
          { nombre: "Por cobrar", ...cartera(i.cobrar.filas, "Cliente") },
          { nombre: "Por pagar", ...cartera(i.pagar.filas, "Proveedor") },
          {
            nombre: "Impuestos",
            columnas: [["Concepto", "que", 46], ["Valor", "valor", 18]],
            filas: con([
              { que: "Ventas facturadas antes de IVA", valor: x.ventas },
              { que: "IVA generado (lo que cobraste)", valor: x.generado },
              { que: "Compras facturadas antes de IVA", valor: x.compras },
              { que: "IVA descontable (lo que pagaste)", valor: x.descontable },
              { que: "Diferencia de IVA", valor: x.generado - x.descontable },
              { que: "Retenciones que te hicieron tus clientes", valor: x.retenidas },
              { que: "Retenciones que les hiciste a tus proveedores", valor: x.practicadas },
              { que: `Del ${verDia(i.desde)} al ${verDia(i.hasta)}. Estimado: confírmalo con tu contador.` },
            ]),
          },
          {
            nombre: "Ventas por cliente",
            columnas: [["Cliente", "name", 34], ["Facturas", "cuantas", 12], ["Facturado", "total", 18], ["Cobrado", "cobrado", 18]],
            filas: con(i.ventas.clientes),
          },
        ],
        "informes",
      );
    }
    default:
      throw new Aviso("No sé qué exportar.");
  }
});
/* eslint-enable @typescript-eslint/no-explicit-any */
