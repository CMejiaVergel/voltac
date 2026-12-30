import React from "react";
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import { getDB } from "../../../../../db";
import { estadoFactura } from "../../../../comun";
import { NOTAS, SALDO } from "../../../../ciclo";
import { leerEmpresa } from "../../../../empresa";
import { InvoicePDF } from "../../../../pdf/VoltacPDF";
import { Aviso, archivoPDF, responder, type Contexto } from "../../../../servidor";

export const GET = responder("No se pudo armar el PDF de la factura.", async (_req, { params }: Contexto) => {
  const { id } = await params;
  const db = await getDB();
  const invoice = await db.get(`SELECT i.*, (${NOTAS}) AS notas, ${SALDO} AS saldo FROM acc_invoices i WHERE i.id = ?`, [id]);
  if (!invoice) throw new Aviso("Esa factura ya no existe.", 404);
  invoice.status = estadoFactura(invoice);

  const [items, thirdParty, payments, empresa] = await Promise.all([
    db.all("SELECT * FROM acc_invoice_items WHERE invoice_id = ? ORDER BY id", [id]),
    db.get(`SELECT * FROM ${invoice.type === "emitted" ? "acc_clients" : "acc_suppliers"} WHERE id = ?`, [invoice.third_party_id]),
    db.all("SELECT * FROM acc_payments WHERE invoice_id = ? ORDER BY date, id", [id]),
    leerEmpresa(),
  ]);
  const papel = React.createElement(InvoicePDF, { invoice, items, payments, thirdParty, empresa });
  return archivoPDF(await renderToBuffer(papel as React.ReactElement<DocumentProps>), invoice.number);
});
