import { getDB } from "../../../db";
import { estadoCotizacion } from "../../comun";
import { crearCotizacion } from "../../documentos";
import { tienePropuesta } from "../../propuesta";
import { cuerpo, responder } from "../../servidor";

/** Las cotizaciones, cada una con qué parte ya se facturó. */
export const GET = responder("No se pudieron cargar las cotizaciones.", async (req) => {
  const estado = new URL(req.url).searchParams.get("status");
  const db = await getDB();
  const filas = await db.all(`
    SELECT q.*, c.name AS client_name, f.number AS invoice_number,
           (SELECT COALESCE(SUM(i.quote_pct), 0) FROM acc_invoices i WHERE i.quote_id = q.id AND i.status != 'Anulada') AS invoiced_pct
    FROM acc_quotes q
    LEFT JOIN acc_clients c ON q.client_id = c.id
    LEFT JOIN acc_invoices f ON q.converted_invoice_id = f.id
    ORDER BY q.issue_date DESC, q.id DESC
  `);
  const cotizaciones = filas.map(({ propuesta, ...q }) => ({ ...q, status: estadoCotizacion(q as never), propuesta: tienePropuesta(propuesta) }));
  return estado ? cotizaciones.filter((q) => q.status === estado) : cotizaciones;
});

export const POST = responder("No se pudo crear la cotización.", async (req) => crearCotizacion(await cuerpo(req)));
