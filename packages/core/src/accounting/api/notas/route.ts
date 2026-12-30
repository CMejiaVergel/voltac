import { esDia } from "../../../fechas";
import { NOTAS, cuadrarFactura, saldoDe } from "../../ciclo";
import { REDONDEO, dinero } from "../../comun";
import { MOTIVOS_NOTA } from "../../impuestos";
import { Aviso, anotar, cuerpo, enTransaccion, exigirAbierto, quien, responder, siguienteNumero } from "../../servidor";

/**
 * Una nota crédito: le quita valor a una factura que ya salió, sin borrarla. Si es por anulación
 * va por todo lo que queda de la factura.
 */
export const POST = responder("No se pudo crear la nota crédito.", async (req) => {
  const d = await cuerpo(req);
  if (!(String(d.motivo) in MOTIVOS_NOTA)) throw new Aviso("Elige el motivo.");
  if (!esDia(d.fecha)) throw new Aviso("Falta la fecha.");
  const autor = await quien();
  const { numero, que, ...estado } = await enTransaccion(async (db) => {
    await exigirAbierto(db, d.fecha);
    const f = await db.get(`SELECT i.*, (${NOTAS}) AS notas FROM acc_invoices i WHERE i.id = ?`, [d.invoice_id]);
    if (!f) throw new Aviso("Esa factura ya no existe.", 404);
    if (["Borrador", "Anulada"].includes(f.status)) throw new Aviso(`La factura está ${f.status === "Borrador" ? "en borrador: corrígela directamente" : "anulada"}.`, 409);
    if (d.fecha.slice(0, 10) < f.issue_date.slice(0, 10)) throw new Aviso("La nota no puede ser anterior a la factura.");
    const queda = f.total - f.notas;
    if (queda <= REDONDEO) throw new Aviso("A esta factura ya no le queda valor.", 409);
    const total = String(d.motivo) === "2" ? queda : Number(d.total) || 0;
    if (!(total > 0) || total > queda + REDONDEO) throw new Aviso(`Escribe un valor hasta ${dinero(queda, f.currency)}, IVA incluido.`);
    // El IVA baja en la misma proporción que tenía la factura.
    const iva = Math.round(((total * f.tax_total) / f.total) * 100) / 100;
    const propio = String(d.numero ?? "").trim();
    const numero = f.type === "received" ? propio : await siguienteNumero(db, "acc_notas", "NC");
    if (!numero) throw new Aviso("Escribe el número de la nota que te mandó el proveedor.");
    await db.run("INSERT INTO acc_notas (invoice_id, numero, fecha, motivo, detalle, base, iva, total, creado_por) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", [
      f.id, numero, d.fecha.slice(0, 10), String(d.motivo), String(d.detalle ?? "").trim(), Math.round((total - iva) * 100) / 100, iva, total, autor,
    ]);
    const saldo = await saldoDe(db, f.id);
    return { numero, que: `${numero} por ${dinero(total, f.currency)} a la factura ${f.number}`, ...(await cuadrarFactura(db, f.id)), a_favor: saldo < -REDONDEO ? -saldo : 0 };
  });
  await anotar("nota_credito", que);
  return { numero, ...estado };
});

export const DELETE = responder("No se pudo quitar la nota.", async (req) => {
  const id = new URL(req.url).searchParams.get("id");
  const que = await enTransaccion(async (db) => {
    const n = await db.get("SELECT * FROM acc_notas WHERE id = ? AND estado = 'Vigente'", [id]);
    if (!n) throw new Aviso("Esa nota ya no está.", 404);
    await exigirAbierto(db, n.fecha);
    await db.run("UPDATE acc_notas SET estado = 'Anulada' WHERE id = ?", [id]);
    await cuadrarFactura(db, n.invoice_id);
    return n.numero;
  });
  await anotar("nota_quitada", que);
});
