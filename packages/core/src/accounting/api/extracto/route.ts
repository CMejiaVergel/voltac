import { getDB } from "../../../db";
import { diasHasta } from "../../../fechas";
import { REDONDEO } from "../../comun";
import { crearMovimiento, registrarPago } from "../../documentos";
import { leerExtractoPDF, leerExtractoTabla, sugerirCuenta } from "../../extracto";
import { pendientes } from "../../informes";
import { extractTextFromPdf } from "../../invoice-parser/extractors/pdf-extractor";
import { Aviso, anotar, cuerpo, enTransaccion, responder } from "../../servidor";
import { leerFilas } from "../../terceros";

const cerca = (a: string, b: string) => Math.abs(diasHasta(a) - diasHasta(b));

/**
 * Lee un extracto y compara cada renglón con lo que ya está: lo que se subió antes, lo que se
 * anotó a mano y las facturas abiertas por ese mismo valor. No guarda nada.
 */
export const POST = responder("No se pudo leer el extracto.", async (req) => {
  const f = await req.formData();
  const archivo = f.get("file");
  const banco = Number(f.get("banco_id"));
  if (!(archivo instanceof File)) throw new Aviso("Elige el extracto en PDF, Excel o CSV.");
  if (!banco) throw new Aviso("Elige de qué cuenta es el extracto.");
  if (archivo.size > 15 * 1024 * 1024) throw new Aviso("El archivo pesa demasiado.");
  const pdf = /\.pdf$/i.test(archivo.name) || archivo.type === "application/pdf";
  const x = pdf ? leerExtractoPDF((await extractTextFromPdf(Buffer.from(await archivo.arrayBuffer()))).text) : leerExtractoTabla(await leerFilas(archivo));
  if (!x) throw new Aviso(pdf ? "No reconozco ese extracto en PDF. Descarga los movimientos en Excel o CSV desde la página del banco." : "No encontré las columnas de fecha, descripción y valor.", 422);

  const db = await getDB();
  const [movimientos, abiertas, cuentas] = await Promise.all([
    db.all("SELECT id, type, date, amount, description, banco_id, huella FROM acc_transactions WHERE status = 'Completado' AND currency = 'COP' AND type != 'Traslado'"),
    pendientes(db),
    db.all("SELECT id, code FROM acc_accounts WHERE is_active = 1"),
  ]);
  const huellas = new Set(movimientos.map((m) => m.huella).filter(Boolean));
  const tomados = new Set<number>();
  const veces = new Map<string, number>();
  const lineas = x.lineas.map((l) => {
    const clave = `${banco}|${l.fecha}|${l.valor}|${l.detalle}`;
    const n = (veces.get(clave) ?? 0) + 1;
    veces.set(clave, n);
    const huella = `${clave}|${n}`;
    const entra = l.valor > 0;
    const valor = Math.abs(l.valor);
    if (huellas.has(huella)) return { ...l, huella, accion: "esta" as const, nota: "Ya lo habías subido" };
    const igual = movimientos
      .filter((m) => !m.huella && !tomados.has(m.id) && (m.type === "Ingreso") === entra && Math.abs(m.amount - valor) <= REDONDEO && cerca(m.date, l.fecha) <= 6 && (!m.banco_id || m.banco_id === banco))
      .sort((a, b) => cerca(a.date, l.fecha) - cerca(b.date, l.fecha))[0];
    if (igual) {
      tomados.add(igual.id);
      return { ...l, huella, accion: "unir" as const, movimiento_id: igual.id, nota: `Ya está anotado: ${igual.description}` };
    }
    const facturas = abiertas.filter((a) => (a.type === "emitted") === entra && (a.currency || "COP") === "COP" && Math.abs(a.saldo - valor) <= REDONDEO && a.issue_date.slice(0, 10) <= l.fecha);
    const cuenta = cuentas.find((c) => c.code === sugerirCuenta(l.detalle, entra))?.id ?? null;
    return facturas.length
      ? { ...l, huella, accion: "factura" as const, factura_id: facturas[0].id, nota: `Mismo valor que la factura ${facturas[0].number} de ${facturas[0].tercero ?? "sin nombre"}`, account_id: cuenta }
      : { ...l, huella, accion: "crear" as const, account_id: cuenta, nota: "" };
  });
  return { ...x, lineas, facturas: abiertas.filter((a) => (a.currency || "COP") === "COP").map((a) => ({ id: a.id, number: a.number, type: a.type, tercero: a.tercero, saldo: a.saldo })) };
});

/** Guarda lo que se decidió para cada renglón. Repetirlo no duplica nada: cada uno lleva su huella. */
export const PUT = responder("No se pudo guardar el extracto.", async (req) => {
  const d = await cuerpo(req);
  const banco_id = Number(d.banco_id);
  const lineas = Array.isArray(d.lineas) ? d.lineas : [];
  if (!banco_id || !lineas.length) throw new Aviso("No llegó nada para guardar.");
  const db = await getDB();
  const cuenta = { nuevos: 0, unidos: 0, pagos: 0 };
  const fallos: string[] = [];
  for (const l of lineas) {
    if (!["crear", "unir", "factura"].includes(l.accion) || !l.huella) continue;
    if (await db.get("SELECT 1 FROM acc_transactions WHERE huella = ? AND status != 'Anulado'", [l.huella])) continue;
    const valor = Math.abs(Number(l.valor));
    const base = { date: l.fecha, amount: valor, method: "Transferencia", banco_id, huella: l.huella };
    try {
      if (l.accion === "unir") {
        await enTransaccion((t) => t.run("UPDATE acc_transactions SET banco_id = ?, huella = ? WHERE id = ? AND huella IS NULL", [banco_id, l.huella, l.movimiento_id]));
        cuenta.unidos++;
      } else if (l.accion === "factura") {
        await registrarPago(l.factura_id, { ...base, reference: l.detalle });
        cuenta.pagos++;
      } else {
        await crearMovimiento({ ...base, type: Number(l.valor) > 0 ? "Ingreso" : "Egreso", description: l.detalle, account_id: l.account_id, payment_method: "Transferencia", currency: "COP" });
        cuenta.nuevos++;
      }
    } catch (e) {
      if (!(e instanceof Aviso)) throw e;
      fallos.push(`${l.fecha} · ${l.detalle}: ${e.message}`);
    }
  }
  await anotar("extracto_subido", `${cuenta.nuevos} movimientos, ${cuenta.pagos} pagos y ${cuenta.unidos} que ya estaban`);
  return { ...cuenta, fallos };
});
