import type { Database } from "sqlite";
import { diasHasta, esDia, hoy, ultimosMeses } from "../fechas";
import { EDADES, edad, estadoCotizacion } from "./comun";
import { COBRADO, NOTAS, SALDO } from "./ciclo";
import { Aviso } from "./servidor";

/**
 * Las cuentas que hay detrás del resumen, los informes y el Excel.
 *
 * Son dos miradas distintas y no se mezclan: lo que **entró y salió** sale de los movimientos
 * completados (la plata que se movió); lo que se **facturó** y sus impuestos, de las facturas.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */

const TERCERO = `
  LEFT JOIN acc_clients c ON i.type = 'emitted' AND i.third_party_id = c.id
  LEFT JOIN acc_suppliers s ON i.type = 'received' AND i.third_party_id = s.id`;

/** Lo que falta por cobrar y por pagar, factura por factura, de la que venció hace más a la que falta más. */
export async function pendientes(db: Database): Promise<any[]> {
  const filas = await db.all(`
    SELECT i.id, i.number, i.type, i.issue_date, i.due_date, i.currency, i.total, i.third_party_id, CASE WHEN i.type = 'emitted' THEN c.document_number ELSE s.document_number END AS nit,
           CASE WHEN i.type = 'emitted' THEN c.name ELSE s.name END AS tercero,
           ${SALDO} AS saldo
    FROM acc_invoices i ${TERCERO}
    WHERE i.status NOT IN ('Borrador', 'Pagada', 'Anulada')
    ORDER BY i.due_date, i.id`);
  return filas
    .filter((f) => f.saldo >= 1)
    .map((f) => {
      const dias = esDia(f.due_date) ? diasHasta(f.due_date) : 0;
      return { ...f, dias, tramo: edad(dias) };
    });
}

/** Las cotizaciones que todavía pueden dar algo: esperando respuesta o aceptadas, y cuánto se les facturó. */
export const cotizacionesVivas = (db: Database): Promise<any[]> =>
  db.all(`
    SELECT q.status, q.expiry_date, q.currency, q.total,
           (SELECT COALESCE(SUM(i.quote_pct), 0) FROM acc_invoices i WHERE i.quote_id = q.id AND i.status != 'Anulada') AS invoiced_pct
    FROM acc_quotes q WHERE q.status IN ('Enviada', 'Vencida', 'Aceptada')`);
export const porFacturar = (q: { status: string; invoiced_pct: number }) => q.status === "Aceptada" && q.invoiced_pct < 100;

export interface Periodo {
  desde: string;
  hasta: string;
  moneda: string;
}

export function leerPeriodo(busca: URLSearchParams): Periodo {
  const desde = busca.get("desde") || `${hoy().slice(0, 4)}-01-01`;
  const hasta = busca.get("hasta") || hoy();
  if (!esDia(desde) || !esDia(hasta)) throw new Aviso("Esas fechas no son válidas.");
  if (hasta < desde) throw new Aviso("La fecha final no puede ser anterior a la inicial.");
  return { desde: desde.slice(0, 10), hasta: hasta.slice(0, 10), moneda: busca.get("moneda") || "COP" };
}

/** Lo que entró y lo que salió, mes a mes. Los meses sin nada van en cero: un hueco se leería como error. */
export async function porMes(db: Database, meses: string[], moneda: string, { desde, hasta }: { desde: string; hasta: string }) {
  const filas = await db.all(
    `SELECT substr(date, 1, 7) AS mes, type, SUM(amount) AS total FROM acc_transactions
     WHERE status = 'Completado' AND currency = ? AND substr(date, 1, 10) BETWEEN ? AND ? GROUP BY mes, type`,
    [moneda, desde, hasta],
  );
  const de = (mes: string, tipo: string) => filas.find((f) => f.mes === mes && f.type === tipo)?.total ?? 0;
  return meses.map((mes) => ({ mes, ingresos: de(mes, "Ingreso"), egresos: de(mes, "Egreso") }));
}

export async function informes(db: Database, { desde, hasta, moneda }: Periodo) {
  const rango = [moneda, desde, hasta];
  const [a1, m1] = desde.split("-").map(Number);
  const [a2, m2] = hasta.split("-").map(Number);
  const meses = ultimosMeses(Math.min(60, (a2 - a1) * 12 + m2 - m1 + 1), hasta);

  const [mensual, categorias, pendiente, iva, retenido, clientes, cotizaciones, monedas] = await Promise.all([
    porMes(db, meses, moneda, { desde, hasta }),
    db.all(
      `SELECT t.type, a.code, COALESCE(a.name, 'Sin categoría') AS name, SUM(t.amount) AS total, COUNT(*) AS cuantos
       FROM acc_transactions t LEFT JOIN acc_accounts a ON a.id = t.account_id
       WHERE t.status = 'Completado' AND t.currency = ? AND substr(t.date, 1, 10) BETWEEN ? AND ?
       GROUP BY t.type, a.id ORDER BY total DESC`,
      rango,
    ),
    pendientes(db),
    db.all(
      `SELECT type, SUM(subtotal * (1 - COALESCE(discount, 0) / 100.0)) AS base, SUM(tax_total) AS iva, COUNT(*) AS cuantas
       FROM acc_invoices WHERE status NOT IN ('Borrador', 'Anulada') AND currency = ? AND substr(issue_date, 1, 10) BETWEEN ? AND ? GROUP BY type`,
      rango,
    ),
    db.all(
      `SELECT i.type, SUM(COALESCE(p.withheld, 0)) AS total FROM acc_payments p JOIN acc_invoices i ON i.id = p.invoice_id
       WHERE i.currency = ? AND substr(p.date, 1, 10) BETWEEN ? AND ? GROUP BY i.type`,
      rango,
    ),
    db.all(
      `SELECT c.id, COALESCE(c.name, 'Sin cliente') AS name, SUM(i.total) AS total, COUNT(*) AS cuantas,
              SUM(CASE WHEN i.status = 'Pagada' THEN i.total ELSE (${COBRADO} WHERE p.invoice_id = i.id) END) AS cobrado
       FROM acc_invoices i LEFT JOIN acc_clients c ON c.id = i.third_party_id
       WHERE i.type = 'emitted' AND i.status NOT IN ('Borrador', 'Anulada') AND i.currency = ? AND substr(i.issue_date, 1, 10) BETWEEN ? AND ?
       GROUP BY i.third_party_id ORDER BY total DESC`,
      rango,
    ),
    db.all(
      "SELECT status, expiry_date, total FROM acc_quotes WHERE status NOT IN ('Borrador', 'Anulada') AND currency = ? AND substr(issue_date, 1, 10) BETWEEN ? AND ?",
      rango,
    ),
    db.all("SELECT DISTINCT currency FROM acc_invoices UNION SELECT DISTINCT currency FROM acc_transactions"),
  ]);

  const suma = (filas: any[], valor = (f: any) => f.total) => filas.reduce((s, f) => s + (valor(f) || 0), 0);
  const cartera = (tipo: string) => {
    const filas = pendiente.filter((f) => f.type === tipo && f.currency === moneda);
    return { filas, total: suma(filas, (f) => f.saldo), tramos: EDADES.map((_, i) => suma(filas.filter((f) => f.tramo === i), (f) => f.saldo)) };
  };
  const de = (filas: any[], tipo: string) => filas.find((f) => f.type === tipo);
  const respuesta = (...estados: string[]) => cotizaciones.filter((q) => estados.includes(estadoCotizacion(q)));
  const ganadas = respuesta("Aceptada", "Convertida");
  const perdidas = respuesta("Rechazada", "Vencida");

  return {
    desde,
    hasta,
    moneda,
    monedas: [...new Set(["COP", ...monedas.map((m) => m.currency).filter(Boolean)])],
    resultado: { mensual, categorias, ingresos: suma(mensual, (m) => m.ingresos), egresos: suma(mensual, (m) => m.egresos) },
    cobrar: cartera("emitted"),
    pagar: cartera("received"),
    impuestos: {
      ventas: de(iva, "emitted")?.base ?? 0,
      generado: de(iva, "emitted")?.iva ?? 0,
      compras: de(iva, "received")?.base ?? 0,
      descontable: de(iva, "received")?.iva ?? 0,
      retenidas: de(retenido, "emitted")?.total ?? 0,
      practicadas: de(retenido, "received")?.total ?? 0,
    },
    ventas: {
      clientes,
      total: suma(clientes),
      cotizado: suma(cotizaciones),
      cotizaciones: cotizaciones.length,
      ganadas: ganadas.length,
      valorGanado: suma(ganadas),
      perdidas: perdidas.length,
      esperando: respuesta("Enviada").length,
    },
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */
