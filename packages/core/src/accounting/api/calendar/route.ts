import { getDB } from "../../../db";
import { estadoCotizacion } from "../../comun";
import { COBRADO } from "../../ciclo";
import { leerEvento } from "../../eventos";
import { cuerpo, enTransaccion, quien, responder } from "../../servidor";

/**
 * Lo que alguien anotó y lo que sale solo de la contabilidad: facturas por cobrar y por pagar,
 * cotizaciones que se vencen sin respuesta y movimientos que quedaron pendientes.
 */
export const GET = responder("No se pudo cargar el calendario.", async (req) => {
  const mes = new URL(req.url).searchParams.get("month"); // AAAA-MM
  const db = await getDB();
  const [propios, facturas, cotizaciones, pendientes] = await Promise.all([
    db.all("SELECT * FROM acc_calendar_events ORDER BY date"),
    db.all(`
      SELECT i.id, i.number, i.type, i.currency, substr(i.due_date, 1, 10) AS date, i.total - (${COBRADO} WHERE p.invoice_id = i.id) AS valor,
             CASE WHEN i.type = 'emitted' THEN c.name ELSE s.name END AS tercero
      FROM acc_invoices i
      LEFT JOIN acc_clients c ON i.type = 'emitted' AND i.third_party_id = c.id
      LEFT JOIN acc_suppliers s ON i.type = 'received' AND i.third_party_id = s.id
      WHERE i.status NOT IN ('Borrador', 'Pagada', 'Anulada')`),
    db.all(`
      SELECT q.id, q.number, q.status, q.expiry_date, q.currency, substr(q.expiry_date, 1, 10) AS date, q.total AS valor, c.name AS tercero
      FROM acc_quotes q LEFT JOIN acc_clients c ON c.id = q.client_id WHERE q.status IN ('Enviada', 'Vencida')`),
    db.all("SELECT id, type, description, currency, substr(date, 1, 10) AS date, amount AS valor FROM acc_transactions WHERE status = 'Pendiente'"),
  ]);

  const solos = [
    ...facturas.map((f) => ({
      ...f,
      id: `inv-${f.id}`,
      type: f.type === "emitted" ? "Cobro" : "Pago",
      title: `${f.type === "emitted" ? "Cobrar" : "Pagar"} ${f.number}`,
      href: `/admin/accounting/facturacion?factura=${f.id}&tipo=${f.type}`,
    })),
    ...cotizaciones.map((q) => ({
      ...q,
      id: `cot-${q.id}`,
      type: "Cotización",
      title: `${estadoCotizacion(q) === "Vencida" ? "Venció" : "Vence"} la cotización ${q.number}`,
      href: `/admin/accounting/cotizaciones?cotizacion=${q.id}`,
    })),
    ...pendientes.map((t) => ({
      ...t,
      id: `mov-${t.id}`,
      type: t.type === "Ingreso" ? "Cobro" : "Pago",
      title: t.description,
      href: "/admin/accounting/ingresos-egresos?estado=Pendiente",
    })),
  ].map(({ id, type, title, date, tercero, valor, currency, href }) => ({ id, type, title, date, tercero, valor, currency, href, virtual: true }));

  const todos = [...propios, ...solos];
  return mes ? todos.filter((e) => e.date?.startsWith(mes)) : todos;
});

export const POST = responder("No se pudo guardar el evento.", async (req) => {
  const e = leerEvento(await cuerpo(req));
  const autor = await quien();
  const { lastID } = await enTransaccion((db) =>
    db.run("INSERT INTO acc_calendar_events (title, type, date, time, description, priority, recurrence, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", [
      e.title, e.type, e.date, e.time, e.description, e.priority, e.recurrence, autor,
    ]),
  );
  return { id: lastID };
});
