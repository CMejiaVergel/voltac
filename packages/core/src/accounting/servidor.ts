import { NextResponse } from "next/server";
import sqlite3 from "sqlite3";
import { open, type Database } from "sqlite";
import { getDB } from "../db";
import { esDia, hoy, verDia } from "../fechas";
import { accountingPath } from "../paths";
import { sesionActual } from "../sesion";
import { auditar } from "../usuarios";
import { currentVertical } from "../vertical";
import { IVA, REDONDEO, neto, type Renglon } from "./comun";

/** Lo que comparten las rutas de contabilidad. */

/* ── Respuestas ──────────────────────────────────────────────────────── */

/** Un error que se le puede mostrar tal cual a quien está usando el panel. */
export class Aviso extends Error {
  constructor(
    mensaje: string,
    readonly codigo = 400,
  ) {
    super(mensaje);
  }
}

export interface Contexto {
  params: Promise<{ id: string }>;
}

/**
 * Envuelve una ruta: lo que devuelve va en `data`, un `Aviso` llega con sus palabras y
 * cualquier otro fallo se registra aquí y afuera solo se dice qué no se pudo hacer.
 */
export function responder<C = unknown>(fallo: string, trabajo: (req: Request, ctx: C) => Promise<unknown>) {
  return async (req: Request, ctx: C): Promise<Response> => {
    try {
      const datos = await trabajo(req, ctx);
      return datos instanceof Response ? datos : NextResponse.json({ success: true, data: datos ?? null });
    } catch (error) {
      if (error instanceof Aviso) {
        return NextResponse.json({ success: false, error: error.message }, { status: error.codigo });
      }
      console.error(error);
      return NextResponse.json({ success: false, error: fallo }, { status: 500 });
    }
  };
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export async function cuerpo(req: Request): Promise<Record<string, any>> {
  const datos = await req.json().catch(() => null);
  if (!datos || typeof datos !== "object") throw new Aviso("No llegaron los datos. Intenta de nuevo.");
  return datos;
}

export function archivoPDF(datos: Buffer, nombre: string): Response {
  // Un número puesto a mano puede traer barras o tildes que rompen la cabecera.
  const archivo = nombre.normalize("NFD").replace(/[^\w.-]+/g, "-");
  return new NextResponse(new Uint8Array(datos), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${archivo}.pdf"` },
  });
}

/** A nombre de quién queda lo que se hace. */
export async function quien(): Promise<string> {
  return (await sesionActual())?.sub ?? "Panel";
}

/** Deja escrito en el registro del panel quién hizo qué. Nunca tumba lo que ya se guardó. */
export async function anotar(accion: string, detalle: string): Promise<void> {
  const sesion = await sesionActual();
  await auditar({ usuario: sesion?.sub ?? null, rol: sesion?.rol ?? null, vertical: currentVertical(), accion, detalle });
}

/* ── Escribir todo o nada ────────────────────────────────────────────── */

let conexion: Promise<Database> | null = null;
let cola: Promise<unknown> = Promise.resolve();

function abrir(): Promise<Database> {
  conexion ??= (async () => {
    await getDB(); // Crea las tablas y las pone al día.
    const db = await open({ filename: accountingPath(), driver: sqlite3.Database });
    await db.exec("PRAGMA foreign_keys = ON");
    await db.exec("PRAGMA busy_timeout = 5000");
    return db;
  })().catch((error) => {
    conexion = null;
    throw error;
  });
  return conexion;
}

/**
 * Guarda todo o no guarda nada.
 *
 * Editar una cotización borraba sus ítems y después los volvía a escribir; si la segunda
 * parte fallaba, la cotización quedaba vacía. Va en una conexión propia porque la de
 * `getDB()` es una sola para todo el proceso: dentro de la transacción de alguien se colaría
 * lo que otras peticiones estuvieran escribiendo. Y de a una, porque SQLite no anida.
 *
 * Toda la contabilidad escribe por aquí, hasta lo de una sola línea: si escribiera también
 * por la otra, las dos se cruzarían y una fallaría con «database is locked».
 */
export function enTransaccion<T>(trabajo: (db: Database) => Promise<T>): Promise<T> {
  const turno = cola.then(async () => {
    const db = await abrir();
    await db.exec("BEGIN IMMEDIATE");
    try {
      const resultado = await trabajo(db);
      await db.exec("COMMIT");
      return resultado;
    } catch (error) {
      await db.exec("ROLLBACK").catch(() => {});
      throw error;
    }
  });
  cola = turno.catch(() => {});
  return turno;
}

/* ── Meses cerrados ──────────────────────────────────────────────────── */

/**
 * Lo que ya se declaró no cambia. Cuando el contador cierra hasta una fecha, nada de antes se
 * crea, se corrige ni se anula hasta que se vuelva a abrir.
 */
export async function exigirAbierto(db: Database, ...fechas: (string | null | undefined)[]): Promise<void> {
  const cierre = (await db.get("SELECT valor FROM acc_ajustes WHERE clave = 'cerrado_hasta'"))?.valor;
  if (cierre && fechas.some((f) => f && f.slice(0, 10) <= cierre)) {
    throw new Aviso(`La contabilidad está cerrada hasta el ${verDia(cierre)}. Ábrela en Contador si de verdad hay que cambiarlo.`, 409);
  }
}

/* ── Cotizaciones y facturas ─────────────────────────────────────────── */

export const SIN_RENGLONES = "Agrega al menos un ítem con su descripción.";

export function leerRenglones(crudos: unknown): Renglon[] {
  if (!Array.isArray(crudos)) return [];
  return crudos
    .map((r) => ({
      description: String(r?.description ?? "").trim(),
      quantity: Number(r?.quantity) || 1,
      unit_price: Number(r?.unit_price) || 0,
      discount_pct: Math.min(100, Math.max(0, Number(r?.discount_pct) || 0)),
      tax_id: String(r?.tax_id ?? "") in IVA ? Number(r.tax_id) : null,
    }))
    .filter((r) => r.description || r.unit_price);
}

const TABLA = {
  cotizacion: { renglones: "acc_quote_items", clave: "quote_id" },
  factura: { renglones: "acc_invoice_items", clave: "invoice_id" },
} as const;

export async function guardarRenglones(db: Database, de: keyof typeof TABLA, id: number | string, renglones: Renglon[]) {
  const { renglones: tabla, clave } = TABLA[de];
  await db.run(`DELETE FROM ${tabla} WHERE ${clave} = ?`, [id]);
  for (const r of renglones) {
    await db.run(
      `INSERT INTO ${tabla} (${clave}, description, quantity, unit_price, discount_pct, tax_id, total) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, r.description, r.quantity, r.unit_price, r.discount_pct, r.tax_id, neto(r)],
    );
  }
}

/**
 * El consecutivo que sigue. Contar las filas repetía números en cuanto entraba una factura
 * con el suyo propio; se mira el mayor que haya con ese prefijo.
 */
export async function siguienteNumero(db: Database, tabla: "acc_quotes" | "acc_invoices" | "acc_notas" | "acc_comprobantes", prefijo: string): Promise<string> {
  const campo = tabla === "acc_quotes" || tabla === "acc_invoices" ? "number" : "numero";
  const filas = await db.all<{ number: string }[]>(`SELECT ${campo} AS number FROM ${tabla} WHERE ${campo} LIKE ?`, [`${prefijo}-%`]);
  const mayor = filas.reduce((m, f) => Math.max(m, Number(/-(\d+)$/.exec(f.number)?.[1]) || 0), 0);
  return `${prefijo}-${hoy().slice(0, 4)}-${String(mayor + 1).padStart(4, "0")}`;
}

/** Dos proveedores sí pueden usar el mismo número; uno solo, no. Las facturas propias no se repiten nunca. */
export async function exigirNumeroLibre(
  db: Database,
  factura: { id?: number | string; type: string; third_party_id: number | string },
  numero: string,
): Promise<void> {
  const recibida = factura.type === "received";
  const otra = await db.get(
    `SELECT id FROM acc_invoices WHERE id != ? AND type = ? AND UPPER(number) = UPPER(?) AND status != 'Anulada'
     ${recibida ? "AND third_party_id = ?" : ""}`,
    [factura.id ?? 0, factura.type, numero, ...(recibida ? [factura.third_party_id] : [])],
  );
  if (otra) throw new Aviso(`Ya hay una factura con el número ${numero}.`, 409);
}

/** Las fechas de un documento: válidas y en orden. */
export function revisarFechas(emision: unknown, vence: unknown, nombre: string): void {
  if (!esDia(emision)) throw new Aviso("Falta la fecha de emisión.");
  if (!esDia(vence)) throw new Aviso(`Falta la fecha de ${nombre}.`);
  if (vence.slice(0, 10) < emision.slice(0, 10)) throw new Aviso(`La fecha de ${nombre} no puede ser anterior a la de emisión.`);
}

/** El saldo y lo que ya se pagó deciden el estado; sin pagos, manda el que tenía. */
export function estadoPorPagos(estado: string, saldo: number, pagado: number): string {
  if (estado === "Anulada") return estado;
  if (pagado > 0) return saldo <= REDONDEO ? "Pagada" : "Parcialmente pagada";
  return estado === "Parcialmente pagada" ? "Enviada" : estado;
}
/* eslint-enable @typescript-eslint/no-explicit-any */
