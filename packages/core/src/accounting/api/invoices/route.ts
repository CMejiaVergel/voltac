import { getDB } from "../../../db";
import { FACTURA_A_MANO, dinero, estadoFactura, totales } from "../../comun";
import { COBRADO } from "../../ciclo";
import {
  Aviso,
  SIN_RENGLONES,
  anotar,
  cuerpo,
  enTransaccion,
  exigirNumeroLibre,
  guardarRenglones,
  leerRenglones,
  quien,
  responder,
  revisarFechas,
  siguienteNumero,
} from "../../servidor";

/** Las facturas de un tipo, con lo que ya se pagó de cada una. */
export const GET = responder("No se pudieron cargar las facturas.", async (req) => {
  const busca = new URL(req.url).searchParams;
  const tipo = busca.get("type");
  const estado = busca.get("status");
  const db = await getDB();
  const filas = await db.all(
    `SELECT i.*, q.number AS quote_number,
            CASE WHEN i.type = 'emitted' THEN c.name ELSE s.name END AS third_party_name,
            CASE WHEN i.type = 'emitted' THEN c.phone ELSE s.phone END AS third_party_phone,
            (${COBRADO} WHERE p.invoice_id = i.id) AS paid
     FROM acc_invoices i
     LEFT JOIN acc_clients c ON i.type = 'emitted' AND i.third_party_id = c.id
     LEFT JOIN acc_suppliers s ON i.type = 'received' AND i.third_party_id = s.id
     LEFT JOIN acc_quotes q ON i.quote_id = q.id
     ${tipo ? "WHERE i.type = ?" : ""}
     ORDER BY i.issue_date DESC, i.id DESC`,
    tipo ? [tipo] : [],
  );
  const facturas = filas.map((f) => {
    const paid = f.status === "Pagada" ? f.total : f.paid;
    return { ...f, status: estadoFactura(f), paid, balance: Math.max(0, f.total - paid) };
  });
  return estado ? facturas.filter((f) => f.status === estado) : facturas;
});

export const POST = responder("No se pudo crear la factura.", async (req) => {
  const d = await cuerpo(req);
  const emitida = d.type === "emitted";
  if (!emitida && d.type !== "received") throw new Aviso("Falta decir si la factura es emitida o recibida.");
  if (!d.third_party_id) throw new Aviso(emitida ? "Elige un cliente." : "Elige un proveedor.");
  revisarFechas(d.issue_date, d.due_date, "vencimiento");
  const renglones = leerRenglones(d.items);
  if (!renglones.length) throw new Aviso(SIN_RENGLONES);

  const descuento = Number(d.discount) || 0;
  const t = totales(renglones, descuento);
  const moneda = d.currency || "COP";
  const propio = String(d.number ?? "").trim();
  const autor = await quien();

  const creada = await enTransaccion(async (db) => {
    if (propio) await exigirNumeroLibre(db, { type: d.type, third_party_id: d.third_party_id }, propio);
    const number = propio || (await siguienteNumero(db, "acc_invoices", emitida ? "FAC" : "FACT-REC"));
    const { lastID } = await db.run(
      `INSERT INTO acc_invoices (number, type, third_party_id, issue_date, due_date, currency, subtotal, discount, tax_total, total, status, notes, terms, account_id, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        number, d.type, d.third_party_id, d.issue_date, d.due_date, moneda, t.subtotal, descuento, t.tax_total, t.total,
        FACTURA_A_MANO.includes(d.status) ? d.status : "Borrador", d.notes || "", d.terms || "", Number(d.account_id) || null, autor,
      ],
    );
    await guardarRenglones(db, "factura", lastID!, renglones);
    return { id: lastID, number };
  });
  await anotar("factura_creada", `${creada.number} por ${dinero(t.total, moneda)}`);
  return creada;
});
