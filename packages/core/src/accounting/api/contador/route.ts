import { getDB } from "../../../db";
import { esDia, hoy, verDia } from "../../../fechas";
import { leerLibro, leerLineas, nombreDe } from "../../libro";
import { claseDe } from "../../puc";
import { Aviso, anotar, cuerpo, enTransaccion, exigirAbierto, quien, responder, siguienteNumero } from "../../servidor";

/** Los comprobantes, hasta dónde está cerrado y lo que hay que arreglar antes de entregar. */
export const GET = responder("No se pudo cargar.", async () => {
  const db = await getDB();
  const [comprobantes, cierre, libro, cuentas] = await Promise.all([
    db.all("SELECT * FROM acc_comprobantes WHERE estado = 'Vigente' ORDER BY fecha DESC, id DESC"),
    db.get("SELECT valor FROM acc_ajustes WHERE clave = 'cerrado_hasta'"),
    leerLibro(db),
    db.all("SELECT code, name FROM acc_accounts WHERE is_active = 1 AND length(code) >= 4 ORDER BY code"),
  ]);
  // Las cuentas de detalle también, para poder escribir el saldo de un banco o de una retención.
  const todas = new Map<string, string>([...libro.nombres].filter(([c]) => c.length >= 4));
  for (const c of cuentas) todas.set(c.code, c.name);
  return {
    comprobantes: comprobantes.map((c) => ({ ...c, lineas: leerLineas(c.lineas).map((l) => ({ ...l, nombre: nombreDe(libro, l.cuenta) })) })),
    cerrado_hasta: cierre?.valor ?? "",
    avisos: libro.avisos,
    cuentas: [...todas].sort(([a], [b]) => a.localeCompare(b)).map(([code, name]) => ({ code, name })),
  };
});

function revisar(d: Record<string, unknown>) {
  if (!["apertura", "ajuste"].includes(String(d.clase))) throw new Aviso("Elige si son saldos iniciales o un ajuste.");
  if (!esDia(d.fecha as string)) throw new Aviso("Falta la fecha.");
  const lineas = leerLineas(d.lineas);
  if (lineas.length < 2) throw new Aviso("Escribe al menos dos cuentas.");
  const mala = lineas.find((l) => l.cuenta.length < 4 || !claseDe(l.cuenta));
  if (mala) throw new Aviso(`La cuenta ${mala.cuenta} no sirve: usa una de cuatro números o más.`);
  const dif = Math.round(lineas.reduce((s, l) => s + l.debito - l.credito, 0) * 100) / 100;
  if (dif) throw new Aviso(`Los débitos y los créditos tienen que ser iguales. Hay ${Math.abs(dif).toLocaleString("es-CO")} de más en ${dif > 0 ? "débitos" : "créditos"}.`);
  const detalle = String(d.detalle ?? "").trim() || (d.clase === "apertura" ? "Saldos iniciales" : "");
  if (!detalle) throw new Aviso("Escribe de qué es el ajuste.");
  return { clase: String(d.clase), fecha: String(d.fecha).slice(0, 10), detalle, lineas: JSON.stringify(lineas) };
}

export const POST = responder("No se pudo guardar el comprobante.", async (req) => {
  const c = revisar(await cuerpo(req));
  const autor = await quien();
  const numero = await enTransaccion(async (db) => {
    await exigirAbierto(db, c.fecha);
    if (c.clase === "apertura" && (await db.get("SELECT 1 FROM acc_comprobantes WHERE clase = 'apertura' AND estado = 'Vigente'"))) throw new Aviso("Ya hay saldos iniciales. Quítalos si quieres escribir otros.", 409);
    const numero = await siguienteNumero(db, "acc_comprobantes", c.clase === "apertura" ? "SI" : "AJ");
    await db.run("INSERT INTO acc_comprobantes (numero, clase, fecha, detalle, lineas, creado_por) VALUES (?, ?, ?, ?, ?, ?)", [numero, c.clase, c.fecha, c.detalle, c.lineas, autor]);
    return numero;
  });
  await anotar("comprobante_creado", `${numero}: ${c.detalle}`);
  return { numero };
});

/** Cierra la contabilidad hasta una fecha, o la abre si llega vacía. */
export const PUT = responder("No se pudo cambiar el cierre.", async (req) => {
  const { cerrado_hasta: f } = await cuerpo(req);
  if (f && (!esDia(f) || f > hoy())) throw new Aviso("Elige una fecha que ya haya pasado.");
  await enTransaccion((db) => db.run("INSERT INTO acc_ajustes (clave, valor) VALUES ('cerrado_hasta', ?) ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor", [f || ""]));
  await anotar("contabilidad_cierre", f ? `Cerrada hasta el ${verDia(f)}` : "Abierta");
});

export const DELETE = responder("No se pudo quitar el comprobante.", async (req) => {
  const id = new URL(req.url).searchParams.get("id");
  const numero = await enTransaccion(async (db) => {
    const c = await db.get("SELECT * FROM acc_comprobantes WHERE id = ? AND estado = 'Vigente'", [id]);
    if (!c) throw new Aviso("Ese comprobante ya no está.", 404);
    await exigirAbierto(db, c.fecha);
    await db.run("UPDATE acc_comprobantes SET estado = 'Anulado' WHERE id = ?", [id]);
    return c.numero;
  });
  await anotar("comprobante_quitado", numero);
});
