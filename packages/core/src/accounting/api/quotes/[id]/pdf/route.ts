import React from "react";
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import { getDB } from "../../../../../db";
import { estadoCotizacion } from "../../../../comun";
import { leerEmpresa } from "../../../../empresa";
import { QuotePDF } from "../../../../pdf/VoltacPDF";
import { Aviso, archivoPDF, responder, type Contexto } from "../../../../servidor";

export const GET = responder("No se pudo armar el PDF de la cotización.", async (_req, { params }: Contexto) => {
  const { id } = await params;
  const db = await getDB();
  const quote = await db.get("SELECT * FROM acc_quotes WHERE id = ?", [id]);
  if (!quote) throw new Aviso("Esa cotización ya no existe.", 404);
  quote.status = estadoCotizacion(quote);

  const [items, client, empresa] = await Promise.all([
    db.all("SELECT * FROM acc_quote_items WHERE quote_id = ? ORDER BY id", [id]),
    db.get("SELECT * FROM acc_clients WHERE id = ?", [quote.client_id]),
    leerEmpresa(),
  ]);
  const papel = React.createElement(QuotePDF, { quote, items, client, empresa });
  return archivoPDF(await renderToBuffer(papel as React.ReactElement<DocumentProps>), quote.number);
});
