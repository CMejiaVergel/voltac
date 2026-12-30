import { hoy, sumarDias } from "../../../../../fechas";
import { dinero, totales, type Renglon } from "../../../../comun";
import { cuadrarCotizacion, facturadoDe } from "../../../../ciclo";
import { leerEmpresa } from "../../../../empresa";
import {
  Aviso,
  anotar,
  enTransaccion,
  exigirAbierto,
  guardarRenglones,
  quien,
  responder,
  siguienteNumero,
  type Contexto,
} from "../../../../servidor";

/**
 * De cotización aceptada a factura, entera o por partes.
 *
 * Un proyecto casi nunca se cobra de una vez: va un anticipo y el resto contra entrega. Cada
 * factura lleva los mismos ítems con el porcentaje que cobra, y la cotización se cierra
 * cuando entre todas suman el cien.
 */
export const POST = responder("No se pudo crear la factura.", async (req, { params }: Contexto) => {
  const { id } = await params;
  const pedido = await req.json().catch(() => ({}));
  const autor = await quien();
  const plazo = Number((await leerEmpresa()).plazo_factura) || 0;

  const hecha = await enTransaccion(async (db) => {
    const q = await db.get("SELECT * FROM acc_quotes WHERE id = ?", [id]);
    if (!q) throw new Aviso("Esa cotización ya no existe.", 404);
    if (q.status === "Anulada") throw new Aviso("Está anulada. Recupérala antes de facturarla.");

    const falta = Math.round((100 - (await facturadoDe(db, id))) * 100) / 100;
    if (falta <= 0) throw new Aviso("Ya está facturada por completo.", 409);
    if (!["Aceptada", "Convertida"].includes(q.status)) throw new Aviso("Márcala como aceptada antes de facturarla.");

    const pct = pedido?.pct === undefined ? falta : Number(pedido.pct);
    if (!(pct > 0) || pct > falta) throw new Aviso(`Escribe un porcentaje entre 1 y ${falta}.`);

    const originales = await db.all<Renglon[]>("SELECT * FROM acc_quote_items WHERE quote_id = ? ORDER BY id", [id]);
    if (!originales.length) throw new Aviso("Esta cotización no tiene ítems. Edítala antes de facturarla.");
    const renglones =
      pct === 100
        ? originales
        : originales.map((r) => ({ ...r, unit_price: (Number(r.unit_price) * pct) / 100, description: `${r.description} (${pct}%)` }));
    const t = totales(renglones, q.discount);
    const notas = [pct === 100 ? "" : `Corresponde al ${pct}% de la cotización ${q.number}.`, q.notes].filter(Boolean).join("\n");

    await exigirAbierto(db, hoy());
    const number = await siguienteNumero(db, "acc_invoices", "FAC");
    const { lastID } = await db.run(
      `INSERT INTO acc_invoices (number, type, third_party_id, issue_date, due_date, currency, subtotal, discount, tax_total, total, status, notes, terms, created_by, quote_id, quote_pct)
       VALUES (?, 'emitted', ?, ?, ?, ?, ?, ?, ?, ?, 'Borrador', ?, ?, ?, ?, ?)`,
      [
        number, q.client_id, hoy(), sumarDias(hoy(), plazo), q.currency || "COP",
        t.subtotal, q.discount || 0, t.tax_total, t.total, notas, q.terms || "", autor, id, pct,
      ],
    );
    await guardarRenglones(db, "factura", lastID!, renglones);
    await cuadrarCotizacion(db, id);
    return { invoice_id: lastID, invoice_number: number, falta: Math.round((falta - pct) * 100) / 100, de: q.number, valor: dinero(t.total, q.currency) };
  });

  await anotar("factura_creada", `${hecha.invoice_number} por ${hecha.valor}, de la cotización ${hecha.de}`);
  return hecha;
});
