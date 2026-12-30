import { getDB } from "../../../../db";
import { avisarAlLead } from "../../../../prospectos";
import { COTIZACION_A_MANO, estadoCotizacion, totales, verEstado } from "../../../comun";
import { facturadoDe } from "../../../ciclo";
import { leerPropuesta } from "../../../propuesta";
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
  type Contexto,
} from "../../../servidor";

const NO_EXISTE = "Esa cotización ya no existe.";

export const GET = responder("No se pudo abrir la cotización.", async (_req, { params }: Contexto) => {
  const { id } = await params;
  const db = await getDB();
  const q = await db.get(
    `SELECT q.*, c.name AS client_name FROM acc_quotes q LEFT JOIN acc_clients c ON q.client_id = c.id WHERE q.id = ?`,
    [id],
  );
  if (!q) throw new Aviso(NO_EXISTE, 404);
  const [items, invoices] = await Promise.all([
    db.all("SELECT * FROM acc_quote_items WHERE quote_id = ? ORDER BY id", [id]),
    db.all("SELECT id, number, quote_pct, total, status FROM acc_invoices WHERE quote_id = ? AND status != 'Anulada' ORDER BY id", [id]),
  ]);
  return { ...q, status: estadoCotizacion(q), propuesta: q.propuesta ? leerPropuesta(q.propuesta) : null, items, invoices };
});

/** Cambia solo lo que llega: marcar una cotización como enviada manda nada más el estado. */
export const PUT = responder("No se pudo guardar la cotización.", async (req, { params }: Contexto) => {
  const { id } = await params;
  const d = await cuerpo(req);

  const { antes, q } = await enTransaccion(async (db) => {
    const q = await db.get("SELECT * FROM acc_quotes WHERE id = ?", [id]);
    if (!q) throw new Aviso(NO_EXISTE, 404);
    const antes = q.status;
    const facturado = await facturadoDe(db, id);

    /* Lo que ya se facturó no cambia por detrás: la factura dejaría de coincidir con lo que se aceptó. */
    const tocaValores = d.items !== undefined || d.client_id !== undefined || d.discount !== undefined || d.currency !== undefined;
    if (tocaValores && (facturado > 0 || antes === "Convertida" || antes === "Anulada")) {
      const { hay } = await db.get("SELECT COUNT(*) AS hay FROM acc_quote_items WHERE quote_id = ?", [id]);
      // Salvo las que perdieron los ítems por un error viejo: a esas hay que poder reponérselos.
      if (hay) {
        throw new Aviso(
          antes === "Anulada" ? "Está anulada. Recupérala antes de cambiarla." : "Ya está en una factura. Duplícala para hacer otra versión.",
          409,
        );
      }
    }

    for (const campo of ["client_id", "issue_date", "expiry_date", "currency", "notes", "terms"]) {
      if (d[campo] !== undefined) q[campo] = d[campo];
    }
    if (d.discount !== undefined) q.discount = Number(d.discount) || 0;
    if (d.propuesta !== undefined) q.propuesta = d.propuesta ? JSON.stringify(leerPropuesta(d.propuesta)) : null;
    if (!q.client_id) throw new Aviso("Elige un cliente.");
    if (d.issue_date !== undefined || d.expiry_date !== undefined) revisarFechas(q.issue_date, q.expiry_date, "vencimiento");

    // «Vencida» la dice la fecha y «Facturada», sus facturas: no se ponen a mano.
    if (COTIZACION_A_MANO.includes(d.status) && d.status !== antes && antes !== "Convertida") {
      if (facturado > 0) throw new Aviso("Ya tiene facturas. Anúlalas antes de cambiarle el estado.", 409);
      q.status = d.status;
    }

    if (d.items !== undefined) {
      const renglones = leerRenglones(d.items);
      if (!renglones.length) throw new Aviso(SIN_RENGLONES);
      // El cliente ya tiene un papel con el valor de antes: este es otro y se tiene que notar.
      const total = q.total;
      Object.assign(q, totales(renglones, q.discount));
      if (antes !== "Borrador" && total !== q.total) q.version = (q.version || 1) + 1;
      await guardarRenglones(db, "cotizacion", id, renglones);
    }

    await db.run(
      `UPDATE acc_quotes SET client_id=?, issue_date=?, expiry_date=?, currency=?, subtotal=?, discount=?, tax_total=?, total=?, status=?, version=?, notes=?, terms=?, propuesta=? WHERE id=?`,
      [
        q.client_id, q.issue_date, q.expiry_date, q.currency || "COP", q.subtotal, q.discount || 0,
        q.tax_total, q.total, q.status, q.version || 1, q.notes || "", q.terms || "", q.propuesta, id,
      ],
    );
    return { antes, q };
  });

  if (q.status !== antes) {
    await anotar("cotizacion_estado", `${q.number}: de ${verEstado(antes)} a ${verEstado(q.status)}`);
    await avisarAlLead(q, q.status, await quien());
  }
  return { status: estadoCotizacion(q) };
});

/** Se anula, no se borra: el consecutivo no puede quedar con huecos sin explicación. */
export const DELETE = responder("No se pudo anular la cotización.", async (_req, { params }: Contexto) => {
  const { id } = await params;
  const number = await enTransaccion(async (db) => {
    const q = await db.get("SELECT number FROM acc_quotes WHERE id = ?", [id]);
    if (!q) throw new Aviso(NO_EXISTE, 404);
    if ((await facturadoDe(db, id)) > 0) throw new Aviso("Ya tiene facturas. Anúlalas primero.", 409);
    await db.run("UPDATE acc_quotes SET status = 'Anulada' WHERE id = ?", [id]);
    return q.number;
  });
  await anotar("cotizacion_anulada", number);
});
