import { getDB } from "../../../../db";
import { FACTURA_A_MANO, REDONDEO, estadoFactura, totales, verEstado } from "../../../comun";
import { NOTAS, cuadrarCotizacion, facturadoDe, pagadoDe, saldoDe } from "../../../ciclo";
import { fiscalDe } from "../../../documentos";
import {
  Aviso,
  SIN_RENGLONES,
  anotar,
  cuerpo,
  enTransaccion,
  exigirAbierto,
  exigirNumeroLibre,
  estadoPorPagos,
  guardarRenglones,
  leerRenglones,
  responder,
  revisarFechas,
  type Contexto,
} from "../../../servidor";

const NO_EXISTE = "Esa factura ya no existe.";

export const GET = responder("No se pudo abrir la factura.", async (_req, { params }: Contexto) => {
  const { id } = await params;
  const db = await getDB();
  const f = await db.get(
    `SELECT i.*, (${NOTAS}) AS notas, q.number AS quote_number, CASE WHEN i.type = 'emitted' THEN c.name ELSE s.name END AS third_party_name
     FROM acc_invoices i
     LEFT JOIN acc_clients c ON i.type = 'emitted' AND i.third_party_id = c.id
     LEFT JOIN acc_suppliers s ON i.type = 'received' AND i.third_party_id = s.id
     LEFT JOIN acc_quotes q ON i.quote_id = q.id
     WHERE i.id = ?`,
    [id],
  );
  if (!f) throw new Aviso(NO_EXISTE, 404);
  const [items, notas_credito, tercero, paid, saldo] = await Promise.all([
    db.all("SELECT * FROM acc_invoice_items WHERE invoice_id = ? ORDER BY id", [id]),
    db.all("SELECT * FROM acc_notas WHERE invoice_id = ? AND estado = 'Vigente' ORDER BY fecha, id", [id]),
    db.get(`SELECT * FROM ${f.type === "emitted" ? "acc_clients" : "acc_suppliers"} WHERE id = ?`, [f.third_party_id]),
    pagadoDe(db, id),
    saldoDe(db, id),
  ]);
  return { ...f, status: estadoFactura(f), retenciones: JSON.parse(f.retenciones || "[]"), items, notas_credito, tercero, paid, balance: Math.max(0, saldo) };
});

/** Cambia solo lo que llega: marcar una factura como enviada manda nada más el estado. */
export const PUT = responder("No se pudo guardar la factura.", async (req, { params }: Contexto) => {
  const { id } = await params;
  const d = await cuerpo(req);

  const { antes, f } = await enTransaccion(async (db) => {
    const f = await db.get("SELECT * FROM acc_invoices WHERE id = ?", [id]);
    if (!f) throw new Aviso(NO_EXISTE, 404);
    const antes = f.status;
    const pagado = await pagadoDe(db, id);
    const { notas } = await db.get(`SELECT (${NOTAS}) AS notas FROM acc_invoices i WHERE i.id = ?`, [id]);
    // Las notas y las condiciones se pueden corregir siempre; lo que mueve cifras, no.
    if (Object.keys(d).some((c) => !["notes", "terms", "cufe"].includes(c))) await exigirAbierto(db, f.issue_date, d.issue_date);

    /* Con pagos encima, cambiar el valor o el cliente deja esos pagos cobrando otra cosa. */
    const tocaValores = ["items", "third_party_id", "discount", "currency", "retenciones"].some((c) => d[c] !== undefined);
    if (tocaValores && notas > 0) throw new Aviso("Tiene notas crédito. Quítalas antes de cambiar el cliente o los valores.", 409);
    if (tocaValores && (pagado > 0 || antes === "Anulada")) {
      const { hay } = await db.get("SELECT COUNT(*) AS hay FROM acc_invoice_items WHERE invoice_id = ?", [id]);
      // Salvo las que perdieron los ítems por un error viejo: a esas hay que poder reponérselos.
      if (hay) {
        throw new Aviso(
          antes === "Anulada" ? "Está anulada. Recupérala antes de cambiarla." : "Tiene pagos. Quítalos antes de cambiar el cliente o los valores.",
          409,
        );
      }
    }

    for (const campo of ["third_party_id", "issue_date", "due_date", "currency", "notes", "terms", "account_id"]) {
      if (d[campo] !== undefined) f[campo] = d[campo];
    }
    if (d.discount !== undefined) f.discount = Number(d.discount) || 0;
    if (!f.third_party_id) throw new Aviso(f.type === "emitted" ? "Elige un cliente." : "Elige un proveedor.");
    if (d.issue_date !== undefined || d.due_date !== undefined) revisarFechas(f.issue_date, f.due_date, "vencimiento");

    const numero = String(d.number ?? "").trim();
    if (numero && numero !== f.number) {
      await exigirNumeroLibre(db, { id, type: f.type, third_party_id: f.third_party_id }, numero);
      f.number = numero;
    }

    if (d.items !== undefined) {
      const renglones = leerRenglones(d.items);
      if (!renglones.length) throw new Aviso(SIN_RENGLONES);
      Object.assign(f, totales(renglones, f.discount));
      if (f.total + REDONDEO < pagado) throw new Aviso("El total no puede quedar por debajo de lo que ya se pagó.");
      await guardarRenglones(db, "factura", id, renglones);
    }

    Object.assign(f, fiscalDe({ ...f, ...d }, f.total));

    if (FACTURA_A_MANO.includes(d.status) && d.status !== antes) {
      if (notas > 0) throw new Aviso("Tiene notas crédito: su estado sale de ellas.", 409);
      if (d.status === "Borrador" && pagado > 0) throw new Aviso("Tiene pagos: no puede volver a borrador.", 409);
      // Al recuperarla vuelve a ocupar su parte de la cotización, si nadie la tomó mientras tanto.
      if (antes === "Anulada" && f.quote_id && (await facturadoDe(db, f.quote_id)) + (f.quote_pct || 0) > 100) {
        throw new Aviso("La cotización de la que salió ya se facturó en otra factura.", 409);
      }
      f.status = d.status;
    }
    // Pagada y parcial salen de los pagos; al cambiar el total hay que volver a mirarlos.
    if (f.status !== "Acreditada") f.status = estadoPorPagos(f.status, f.total - f.retenido - notas * (1 - f.retenido / (f.total || 1)) - pagado, pagado);

    await db.run(
      `UPDATE acc_invoices SET number=?, third_party_id=?, issue_date=?, due_date=?, currency=?, subtotal=?, discount=?, tax_total=?, total=?, status=?, notes=?, terms=?, account_id=?,
       concepto=?, retenciones=?, retenido=?, trm=?, clase=?, medio_pago=?, cufe=? WHERE id=?`,
      [
        f.number, f.third_party_id, f.issue_date, f.due_date, f.currency || "COP", f.subtotal, f.discount || 0,
        f.tax_total, f.total, f.status, f.notes || "", f.terms || "", Number(f.account_id) || null,
        f.concepto, f.retenciones, f.retenido, f.trm, f.clase, f.medio_pago, f.cufe, id,
      ],
    );
    if (antes === "Anulada") await cuadrarCotizacion(db, f.quote_id);
    return { antes, f };
  });

  if (f.status !== antes) await anotar("factura_estado", `${f.number}: de ${verEstado(antes)} a ${verEstado(f.status, f.type === "received")}`);
  return { status: estadoFactura(f) };
});

/** Se anula, no se borra. Con pagos encima primero hay que quitarlos: si no, esa plata queda sin factura. */
export const DELETE = responder("No se pudo anular la factura.", async (_req, { params }: Contexto) => {
  const { id } = await params;
  const number = await enTransaccion(async (db) => {
    const f = await db.get(`SELECT i.number, i.type, i.quote_id, i.issue_date, i.cufe, (${NOTAS}) AS notas FROM acc_invoices i WHERE i.id = ?`, [id]);
    if (!f) throw new Aviso(NO_EXISTE, 404);
    await exigirAbierto(db, f.issue_date);
    // Una factura que ya pasó por la DIAN existe para siempre: se le hace una nota crédito.
    if (f.cufe && f.type === "emitted") throw new Aviso("Ya está validada por la DIAN: no se anula, se le hace una nota crédito.", 409);
    if (f.notas > 0) throw new Aviso("Tiene notas crédito. Quítalas antes de anularla.", 409);
    if ((await pagadoDe(db, id)) > 0) throw new Aviso("Tiene pagos registrados. Quítalos antes de anularla.", 409);
    await db.run("UPDATE acc_invoices SET status = 'Anulada' WHERE id = ?", [id]);
    await cuadrarCotizacion(db, f.quote_id);
    return f.number;
  });
  await anotar("factura_anulada", number);
});
