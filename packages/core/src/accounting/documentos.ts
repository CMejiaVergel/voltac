import { avisarAlLead } from "../prospectos";
import { esDia } from "../fechas";
import { cuadrarFactura, saldoDe } from "./ciclo";
import { COTIZACION_A_MANO, DE_UN_PAGO, FACTURA_A_MANO, MONEDAS, REDONDEO, dinero, totales } from "./comun";
import { CONCEPTOS, leerRetenciones, sumaRetenciones } from "./impuestos";
import { leerMovimiento } from "./movimientos";
import { leerPropuesta } from "./propuesta";
import { Aviso, SIN_RENGLONES, anotar, enTransaccion, exigirAbierto, exigirNumeroLibre, guardarRenglones, leerRenglones, quien, revisarFechas, siguienteNumero } from "./servidor";

/**
 * Crear documentos. Lo usan las pantallas y el asistente, para que una factura que se pide
 * hablando pase por las mismas revisiones que una que se llena a mano.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
type Datos = Record<string, any>;

const moneda = (v: unknown) => (MONEDAS.includes(String(v)) ? String(v) : "COP");

/** Lo tributario de una factura, revisado contra su total. */
export function fiscalDe(d: Datos, total: number) {
  const retenciones = leerRetenciones(d.retenciones);
  const retenido = sumaRetenciones(retenciones);
  if (retenido > 0 && retenido >= total) throw new Aviso("Las retenciones no pueden ser iguales o mayores que el total.");
  return {
    concepto: CONCEPTOS.some((c) => c.id === d.concepto) ? (d.concepto as string) : null,
    retenciones: JSON.stringify(retenciones),
    retenido,
    trm: Number(d.trm) > 0 ? Number(d.trm) : null,
    clase: d.clase === "soporte" ? "soporte" : null,
    medio_pago: String(d.medio_pago ?? "").slice(0, 40) || null,
    cufe: String(d.cufe ?? "").trim().slice(0, 120) || null,
  };
}

export async function crearFactura(d: Datos): Promise<{ id: number; number: string }> {
  const emitida = d.type === "emitted";
  if (!emitida && d.type !== "received") throw new Aviso("Falta decir si la factura es emitida o recibida.");
  if (!d.third_party_id) throw new Aviso(emitida ? "Elige un cliente." : "Elige un proveedor.");
  revisarFechas(d.issue_date, d.due_date, "vencimiento");
  const renglones = leerRenglones(d.items);
  if (!renglones.length) throw new Aviso(SIN_RENGLONES);

  const descuento = Number(d.discount) || 0;
  const t = totales(renglones, descuento);
  const x = fiscalDe(d, t.total);
  const propio = String(d.number ?? "").trim();
  const autor = await quien();

  const creada = await enTransaccion(async (db) => {
    await exigirAbierto(db, d.issue_date);
    if (propio) await exigirNumeroLibre(db, { type: d.type, third_party_id: d.third_party_id }, propio);
    const number = propio || (await siguienteNumero(db, "acc_invoices", emitida ? "FAC" : x.clase === "soporte" ? "DS" : "FACT-REC"));
    const { lastID } = await db.run(
      `INSERT INTO acc_invoices (number, type, third_party_id, issue_date, due_date, currency, subtotal, discount, tax_total, total, status, notes, terms, account_id, created_by,
                                 concepto, retenciones, retenido, trm, clase, medio_pago, cufe)
       VALUES (${Array(22).fill("?").join(", ")})`,
      [
        number, d.type, d.third_party_id, d.issue_date, d.due_date, moneda(d.currency), t.subtotal, descuento, t.tax_total, t.total,
        FACTURA_A_MANO.includes(d.status) ? d.status : "Borrador", d.notes || "", d.terms || "", Number(d.account_id) || null, autor,
        x.concepto, x.retenciones, x.retenido, x.trm, x.clase, x.medio_pago, x.cufe,
      ],
    );
    await guardarRenglones(db, "factura", lastID!, renglones);
    return { id: lastID!, number };
  });
  await anotar("factura_creada", `${creada.number} por ${dinero(t.total, moneda(d.currency))}`);
  return creada;
}

export async function crearCotizacion(d: Datos): Promise<{ id: number; number: string }> {
  if (!d.client_id) throw new Aviso("Elige un cliente.");
  revisarFechas(d.issue_date, d.expiry_date, "vencimiento");
  const renglones = leerRenglones(d.items);
  if (!renglones.length) throw new Aviso(SIN_RENGLONES);

  const descuento = Number(d.discount) || 0;
  const t = totales(renglones, descuento);
  const estado = COTIZACION_A_MANO.includes(d.status) ? d.status : "Borrador";
  const origen = /^[a-z]+:\d+$/.test(d.lead_ref ?? "") ? d.lead_ref : null;
  const propuesta = d.propuesta ? JSON.stringify(leerPropuesta(d.propuesta)) : null;

  const creada = await enTransaccion(async (db) => {
    const number = await siguienteNumero(db, "acc_quotes", "COT");
    const { lastID } = await db.run(
      `INSERT INTO acc_quotes (number, client_id, issue_date, expiry_date, currency, subtotal, discount, tax_total, total, status, notes, terms, lead_ref, propuesta, version)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [
        number, d.client_id, d.issue_date, d.expiry_date, moneda(d.currency), t.subtotal, descuento, t.tax_total, t.total,
        estado, d.notes || "", d.terms || "", origen, propuesta,
      ],
    );
    await guardarRenglones(db, "cotizacion", lastID!, renglones);
    return { id: lastID!, number };
  });
  await anotar("cotizacion_creada", `${creada.number} por ${dinero(t.total, moneda(d.currency))}`);
  await avisarAlLead({ number: creada.number, lead_ref: origen }, estado, await quien());
  return creada;
}

/** Le pone la propuesta a una cotización que ya existe. Los valores no cambian. */
export async function ponerPropuesta(id: number, propuesta: unknown): Promise<string> {
  return enTransaccion(async (db) => {
    const q = await db.get("SELECT number, status FROM acc_quotes WHERE id = ?", [id]);
    if (!q || q.status === "Anulada") throw new Aviso("Esa cotización ya no existe o está anulada.", 404);
    await db.run("UPDATE acc_quotes SET propuesta = ? WHERE id = ?", [JSON.stringify(leerPropuesta(propuesta)), id]);
    return q.number as string;
  });
}

/**
 * Registra un pago. Lo que entró al banco queda además en ingresos o egresos; lo que el
 * cliente retuvo cubre la factura, pero no es plata que haya llegado.
 */
export async function registrarPago(id: number | string, d: Datos) {
  const monto = Number(d.amount) || 0;
  const retenido = Number(d.withheld) || 0;
  if (monto < 0 || retenido < 0 || !(monto + retenido > 0)) throw new Aviso("Escribe cuánto se pagó.");
  if (!esDia(d.date)) throw new Aviso("Falta la fecha del pago.");
  const medio = String(d.method || "Transferencia");
  const autor = await quien();

  const { factura, ...estado } = await enTransaccion(async (db) => {
    await exigirAbierto(db, d.date);
    const f = await db.get(
      `SELECT i.*, CASE WHEN i.type = 'emitted' THEN c.name ELSE s.name END AS tercero
       FROM acc_invoices i
       LEFT JOIN acc_clients c ON i.type = 'emitted' AND i.third_party_id = c.id
       LEFT JOIN acc_suppliers s ON i.type = 'received' AND i.third_party_id = s.id
       WHERE i.id = ?`,
      [id],
    );
    if (!f) throw new Aviso("Esa factura ya no existe.", 404);
    const emitida = f.type === "emitted";
    if (f.status === "Anulada") throw new Aviso("La factura está anulada.", 409);
    if (f.status === "Borrador") {
      throw new Aviso(emitida ? "Todavía es un borrador. Márcala como enviada antes de registrar el pago." : "Todavía es un borrador. Déjala por pagar antes de registrar el pago.", 409);
    }

    const saldo = f.status === "Pagada" ? 0 : await saldoDe(db, id);
    if (d.date.slice(0, 10) < f.issue_date.slice(0, 10)) throw new Aviso("El pago no puede ser anterior a la factura.");
    if (saldo < REDONDEO) throw new Aviso("Esta factura ya está pagada.");
    if (monto + retenido > saldo + REDONDEO) throw new Aviso(`El saldo es ${dinero(saldo, f.currency)}. El pago no puede ser mayor.`);

    const { lastID } = await db.run(
      "INSERT INTO acc_payments (invoice_id, date, amount, withheld, method, reference, notes, trm) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [id, d.date, monto, retenido, medio, d.reference || "", d.notes || "", Number(d.trm) || null],
    );

    // Si esa plata ya estaba anotada (o llegó en un extracto), es la misma: se une y no se repite.
    if (monto > 0 && Number(d.movimiento_id)) {
      const m = await db.get("SELECT * FROM acc_transactions WHERE id = ? AND status = 'Completado' AND COALESCE(reference_type, '') = ''", [d.movimiento_id]);
      if (!m || m.type !== (emitida ? "Ingreso" : "Egreso") || Math.abs(m.amount - monto) > REDONDEO) throw new Aviso("Ese movimiento no corresponde a este pago.");
      await exigirAbierto(db, m.date);
      await db.run("UPDATE acc_transactions SET reference_type = ?, reference_id = ? WHERE id = ?", [DE_UN_PAGO, String(lastID), m.id]);
    } else if (monto > 0) {
      const cuenta = f.account_id ?? (await db.get("SELECT id FROM acc_accounts WHERE code = ?", [emitida ? "41" : "51"]))?.id ?? null;
      await db.run(
        `INSERT INTO acc_transactions (type, date, amount, currency, account_id, description, payment_method, status, reference_id, reference_type, notes, banco_id, huella, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'Completado', ?, ?, ?, ?, ?, ?)`,
        [
          emitida ? "Ingreso" : "Egreso", d.date, monto, f.currency || "COP", cuenta,
          `Pago de la factura ${f.number}${f.tercero ? ` · ${f.tercero}` : ""}`, medio, String(lastID), DE_UN_PAGO, d.reference || "", Number(d.banco_id) || null, d.huella || null, autor,
        ],
      );
    }
    return { factura: f, ...(await cuadrarFactura(db, id)) };
  });
  await anotar("pago_registrado", `${dinero(monto + retenido, factura.currency)} en la factura ${factura.number}`);
  return estado;
}

export async function crearMovimiento(d: Datos): Promise<{ id: number }> {
  const m = leerMovimiento(d);
  const autor = await quien();
  const { lastID } = await enTransaccion(async (db) => {
    await exigirAbierto(db, m.date);
    return db.run(
      `INSERT INTO acc_transactions (type, date, amount, currency, account_id, description, payment_method, status, notes, banco_id, banco_destino, trm, tercero_ref, huella, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [m.type, m.date, m.amount, m.currency, m.account_id, m.description, m.payment_method, m.status, m.notes, m.banco_id, m.banco_destino, m.trm, m.tercero_ref, d.huella || null, autor],
    );
  });
  await anotar("movimiento_creado", `${m.type} de ${dinero(m.amount, m.currency)}: ${m.description}`);
  return { id: lastID! };
}

/* eslint-enable @typescript-eslint/no-explicit-any */
