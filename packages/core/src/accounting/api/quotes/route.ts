import { getDB } from "../../../db";
import { avisarAlLead } from "../../../prospectos";
import { COTIZACION_A_MANO, dinero, estadoCotizacion, totales } from "../../comun";
import {
  Aviso,
  SIN_RENGLONES,
  anotar,
  cuerpo,
  enTransaccion,
  guardarRenglones,
  leerRenglones,
  quien,
  responder,
  revisarFechas,
  siguienteNumero,
} from "../../servidor";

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
  const cotizaciones = filas.map((q) => ({ ...q, status: estadoCotizacion(q) }));
  return estado ? cotizaciones.filter((q) => q.status === estado) : cotizaciones;
});

export const POST = responder("No se pudo crear la cotización.", async (req) => {
  const d = await cuerpo(req);
  if (!d.client_id) throw new Aviso("Elige un cliente.");
  revisarFechas(d.issue_date, d.expiry_date, "vencimiento");
  const renglones = leerRenglones(d.items);
  if (!renglones.length) throw new Aviso(SIN_RENGLONES);

  const descuento = Number(d.discount) || 0;
  const t = totales(renglones, descuento);
  const moneda = d.currency || "COP";
  const estado = COTIZACION_A_MANO.includes(d.status) ? d.status : "Borrador";
  const origen = /^[a-z]+:\d+$/.test(d.lead_ref ?? "") ? d.lead_ref : null;

  const creada = await enTransaccion(async (db) => {
    const number = await siguienteNumero(db, "acc_quotes", "COT");
    const { lastID } = await db.run(
      `INSERT INTO acc_quotes (number, client_id, issue_date, expiry_date, currency, subtotal, discount, tax_total, total, status, notes, terms, lead_ref, version)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [
        number, d.client_id, d.issue_date, d.expiry_date, moneda, t.subtotal, descuento, t.tax_total, t.total,
        estado, d.notes || "", d.terms || "", origen,
      ],
    );
    await guardarRenglones(db, "cotizacion", lastID!, renglones);
    return { id: lastID, number };
  });
  await anotar("cotizacion_creada", `${creada.number} por ${dinero(t.total, moneda)}`);
  await avisarAlLead({ number: creada.number, lead_ref: origen }, estado, await quien());
  return creada;
});
