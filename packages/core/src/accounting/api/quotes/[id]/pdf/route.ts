import React from "react";
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import { getDB } from "../../../../../db";
import { estadoCotizacion } from "../../../../comun";
import { leerEmpresa } from "../../../../empresa";
import { PropuestaPDF } from "../../../../pdf/PropuestaPDF";
import { leerPropuesta, tienePropuesta } from "../../../../propuesta";
import { QuotePDF } from "../../../../pdf/VoltacPDF";
import { Aviso, archivoPDF, responder, type Contexto } from "../../../../servidor";

export const GET = responder("No se pudo armar el PDF de la cotización.", async (req, { params }: Contexto) => {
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
  if (new URL(req.url).searchParams.get("tipo") === "propuesta") {
    if (!tienePropuesta(quote.propuesta)) throw new Aviso("Esta cotización todavía no tiene propuesta. Escríbela primero.", 404);
    const propuesta = React.createElement(PropuestaPDF, { quote, items, client, empresa, propuesta: leerPropuesta(quote.propuesta) });
    return archivoPDF(await renderToBuffer(propuesta as React.ReactElement<DocumentProps>), `Propuesta-${quote.number}`);
  }
  const papel = React.createElement(QuotePDF, { quote, items, client, empresa });
  return archivoPDF(await renderToBuffer(papel as React.ReactElement<DocumentProps>), quote.number);
});
