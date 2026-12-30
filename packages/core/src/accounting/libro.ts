import type { Database } from "sqlite";
import { DE_UN_PAGO } from "./comun";
import { conceptosDe, leerRetenciones, type Retencion, type TablaFiscal } from "./impuestos";
import { PUC, SUBCUENTAS, claseDe } from "./puc";

/**
 * El libro contable: cada documento convertido en un asiento que cuadra.
 *
 * No se guarda, se arma: si se corrige una factura, el balance cambia con ella y nunca quedan
 * dos verdades. Todo va en pesos; lo que está en otra moneda necesita la tasa del día (TRM) y,
 * si no la tiene, queda por fuera y se dice.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
export interface Linea {
  cuenta: string;
  debito: number;
  credito: number;
  detalle?: string;
}
export interface Asiento {
  fecha: string;
  numero: string;
  clase: "Factura de venta" | "Factura de compra" | "Nota crédito" | "Pago recibido" | "Pago hecho" | "Ingreso" | "Egreso" | "Traslado" | "Saldos iniciales" | "Ajuste";
  detalle: string;
  tercero: string;
  nit: string;
  enlace: string;
  lineas: Linea[];
}
export interface Libro {
  asientos: Asiento[];
  nombres: Map<string, string>;
  /** Lo que no se pudo contar o quedó a medias, en palabras. */
  avisos: { texto: string; enlace?: string }[];
}

export const CUENTA_BANCO: Record<string, string> = { ahorros: "1120", corriente: "1110", caja: "1105", tarjeta: "2105" };
export const cuentaDeBanco = (b: { id: number; clase: string }) => `${CUENTA_BANCO[b.clase] ?? "1120"}${String(b.id).padStart(2, "0")}`;

const RETUVIERON: Record<string, string> = { renta: "135515", iva: "135517", ica: "135518" };
const centavos = (n: number) => Math.round(n * 100) / 100;
const dia = (f: string) => String(f).slice(0, 10);

/** Junta un asiento y le quita los ceros. El centavo que sobre del redondeo va a la línea más grande. */
function armar(a: Omit<Asiento, "lineas">, crudas: [string, number, string?][]): Asiento | null {
  // Positivo es débito; negativo, crédito.
  const lineas = crudas
    .map(([cuenta, v, detalle]) => ({ cuenta, v: centavos(v), detalle }))
    .filter((l) => l.v !== 0);
  if (!lineas.length) return null;
  const sobra = centavos(lineas.reduce((s, l) => s + l.v, 0));
  if (sobra && Math.abs(sobra) < 1) {
    const mayor = lineas.reduce((m, l) => (Math.abs(l.v) > Math.abs(m.v) ? l : m));
    mayor.v = centavos(mayor.v - sobra);
  }
  return { ...a, lineas: lineas.map(({ cuenta, v, detalle }) => ({ cuenta, debito: Math.max(0, v), credito: Math.max(0, -v), detalle })) };
}

/** Las cuentas a las que va cada retención: a favor si nos la hicieron, por pagar si la hicimos. */
function cuentaRetencion(r: Retencion, emitida: boolean, concepto: string | null, tabla?: TablaFiscal) {
  if (emitida) return RETUVIERON[r.clase];
  if (r.clase === "iva") return "2367";
  if (r.clase === "ica") return "2368";
  return conceptosDe(tabla).find((c) => c.id === concepto)?.cuenta ?? "236540";
}

export async function leerLibro(db: Database, tabla?: TablaFiscal): Promise<Libro> {
  const [cuentas, bancos, facturas, notas, pagos, movimientos, comprobantes, clientes, proveedores] = await Promise.all([
    db.all("SELECT id, code, name FROM acc_accounts"),
    db.all("SELECT * FROM acc_bancos ORDER BY id"),
    db.all("SELECT * FROM acc_invoices WHERE status NOT IN ('Borrador', 'Anulada')"),
    db.all("SELECT * FROM acc_notas WHERE estado = 'Vigente'"),
    db.all(
      `SELECT p.*, t.banco_id, t.id AS movimiento FROM acc_payments p
       LEFT JOIN acc_transactions t ON t.reference_type = '${DE_UN_PAGO}' AND t.reference_id = CAST(p.id AS TEXT) AND t.status = 'Completado'`,
    ),
    db.all(`SELECT * FROM acc_transactions WHERE status = 'Completado' AND COALESCE(reference_type, '') != '${DE_UN_PAGO}'`),
    db.all("SELECT * FROM acc_comprobantes WHERE estado = 'Vigente'"),
    db.all("SELECT id, name, document_number, dv FROM acc_clients"),
    db.all("SELECT id, name, document_number, dv FROM acc_suppliers"),
  ]);

  const nombres = new Map<string, string>([...PUC.map(([c, n]) => [c, n] as [string, string]), ...Object.entries(SUBCUENTAS), ...cuentas.map((c: any) => [c.code, c.name] as [string, string])]);
  for (const b of bancos) nombres.set(cuentaDeBanco(b), b.nombre);
  const avisos: Libro["avisos"] = [];
  const asientos: Asiento[] = [];
  const poner = (a: Asiento | null) => a && asientos.push(a);

  const codigo = new Map<number, string>(cuentas.map((c: any) => [c.id, c.code]));
  const banco = (id: number | null, medio?: string) => {
    const b = bancos.find((x: any) => x.id === id) ?? bancos.find((x: any) => (x.clase === "caja") === (medio === "Efectivo")) ?? bancos[0];
    return b ? cuentaDeBanco(b) : "112001";
  };
  const ficha = (lista: any[], id: unknown) => {
    const t = lista.find((x) => x.id === Number(id));
    return { tercero: t?.name ?? "", nit: t?.document_number ? `${t.document_number}${t.dv ? `-${t.dv}` : ""}` : "" };
  };
  /** Cuántos pesos vale una unidad de esa moneda; `null` si no se sabe. */
  const enPesos = (moneda: string | null, trm: number | null, texto: string, enlace: string) => {
    if (!moneda || moneda === "COP") return 1;
    if (Number(trm) > 0) return Number(trm);
    avisos.push({ texto: `${texto} está en ${moneda} y no tiene la tasa de cambio: no se suma.`, enlace });
    return null;
  };

  const sinCategoria = { ingresos: 0, egresos: 0 };
  const por = new Map<number, any>();
  for (const f of facturas) {
    por.set(f.id, f);
    const emitida = f.type === "emitted";
    const enlace = `/admin/accounting/facturacion?factura=${f.id}&tipo=${f.type}`;
    f.enlace = enlace;
    f.quien = ficha(emitida ? clientes : proveedores, f.third_party_id);
    f.cambio = enPesos(f.currency, f.trm, `La factura ${f.number}`, enlace);
    if (f.cambio === null) continue;
    const base = f.subtotal * (1 - (f.discount || 0) / 100);
    f.propia = codigo.get(f.account_id) ?? (emitida ? "4155" : "5195");
    if (!emitida && !f.account_id) avisos.push({ texto: `La factura ${f.number} de ${f.quien.tercero || "un proveedor"} no tiene categoría: quedó en gastos diversos.`, enlace });
    f.rets = leerRetenciones(f.retenciones);
    f.reversa = [
      ...f.rets.map((r: Retencion) => [cuentaRetencion(r, emitida, f.concepto, tabla), r.valor * f.cambio, r.concepto]),
    ];
    const s = emitida ? 1 : -1;
    poner(
      armar({ fecha: dia(f.issue_date), numero: f.number, clase: emitida ? "Factura de venta" : "Factura de compra", detalle: emitida ? "Venta" : "Compra", enlace, ...f.quien }, [
        [emitida ? "1305" : "2205", s * (f.total - (f.retenido || 0)) * f.cambio],
        ...f.reversa.map(([c, v, d]: any) => [c, s * v, d] as [string, number, string]),
        [f.propia, -s * base * f.cambio],
        [emitida ? "240801" : "240802", -s * f.tax_total * f.cambio],
      ]),
    );
  }

  for (const n of notas) {
    const f = por.get(n.invoice_id);
    if (!f || f.cambio === null) continue;
    const emitida = f.type === "emitted";
    const s = emitida ? 1 : -1;
    const parte = f.total ? n.total / f.total : 0;
    poner(
      armar({ fecha: dia(n.fecha), numero: n.numero, clase: "Nota crédito", detalle: `Sobre la factura ${f.number}`, enlace: f.enlace, ...f.quien }, [
        [emitida ? "4175" : f.propia, s * n.base * f.cambio],
        [emitida ? "240801" : "240802", s * n.iva * f.cambio],
        ...f.reversa.map(([c, v, d]: any) => [c, -s * v * parte, d] as [string, number, string]),
        [emitida ? "1305" : "2205", -s * (n.total - (f.retenido || 0) * parte) * f.cambio],
      ]),
    );
  }

  for (const p of pagos) {
    const f = por.get(p.invoice_id);
    if (!f || f.cambio === null) continue;
    const emitida = f.type === "emitted";
    const s = emitida ? 1 : -1;
    const entro = p.amount * (Number(p.trm) || f.cambio);
    const cubre = (p.amount + (p.withheld || 0)) * f.cambio;
    const cambio = centavos(entro + (p.withheld || 0) * f.cambio - cubre) * s;
    poner(
      armar({ fecha: dia(p.date), numero: f.number, clase: emitida ? "Pago recibido" : "Pago hecho", detalle: `Pago de la factura ${f.number}`, enlace: f.enlace, ...f.quien }, [
        [banco(p.banco_id, p.method), s * entro],
        [emitida ? "135515" : "236540", s * (p.withheld || 0) * f.cambio, "Retención descontada del pago"],
        [emitida ? "1305" : "2205", -s * cubre],
        [cambio > 0 ? "421020" : "530525", -cambio, "Diferencia en cambio"],
      ]),
    );
  }

  for (const m of movimientos) {
    const enlace = `/admin/accounting/ingresos-egresos?movimiento=${m.id}`;
    const cambio = enPesos(m.currency, m.trm, `El movimiento «${m.description}»`, enlace);
    if (cambio === null) continue;
    const v = m.amount * cambio;
    const [de, id] = String(m.tercero_ref ?? "").split(":");
    const quien = id ? ficha(de === "c" ? clientes : proveedores, id) : { tercero: "", nit: "" };
    const base = { fecha: dia(m.date), numero: `MOV-${m.id}`, clase: m.type, detalle: m.description, enlace, ...quien };
    if (m.type === "Traslado") {
      poner(armar(base, [[banco(m.banco_destino), v], [banco(m.banco_id), -v]]));
      continue;
    }
    const entra = m.type === "Ingreso";
    const cuenta = codigo.get(m.account_id);
    if (!cuenta) sinCategoria[entra ? "ingresos" : "egresos"]++;
    poner(armar(base, [[banco(m.banco_id, m.payment_method), entra ? v : -v], [cuenta ?? (entra ? "4295" : "5195"), entra ? -v : v]]));
  }
  if (sinCategoria.ingresos) avisos.push({ texto: `${sinCategoria.ingresos} ${sinCategoria.ingresos === 1 ? "ingreso no tiene" : "ingresos no tienen"} categoría: quedaron en ingresos diversos.`, enlace: "/admin/accounting/ingresos-egresos?sin=categoria" });
  if (sinCategoria.egresos) avisos.push({ texto: `${sinCategoria.egresos} ${sinCategoria.egresos === 1 ? "egreso no tiene" : "egresos no tienen"} categoría: quedaron en gastos diversos.`, enlace: "/admin/accounting/ingresos-egresos?sin=categoria" });

  for (const c of comprobantes) {
    poner(
      armar(
        { fecha: dia(c.fecha), numero: c.numero, clase: c.clase === "apertura" ? "Saldos iniciales" : "Ajuste", detalle: c.detalle, tercero: "", nit: "", enlace: `/admin/accounting/contador?comprobante=${c.id}` },
        leerLineas(c.lineas).map((l) => [l.cuenta, l.debito - l.credito, l.detalle]),
      ),
    );
  }

  asientos.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.numero.localeCompare(b.numero));
  return { asientos, nombres, avisos };
}

export function leerLineas(crudas: unknown): Linea[] {
  const lista = typeof crudas === "string" ? JSON.parse(crudas || "[]") : crudas;
  if (!Array.isArray(lista)) return [];
  return lista
    .map((l) => ({ cuenta: String(l?.cuenta ?? "").replace(/\D/g, ""), debito: centavos(Math.max(0, Number(l?.debito) || 0)), credito: centavos(Math.max(0, Number(l?.credito) || 0)), detalle: String(l?.detalle ?? "").slice(0, 200) }))
    .filter((l) => l.cuenta && (l.debito || l.credito));
}

/** El nombre de una cuenta; si la subcuenta no tiene, el de la que la contiene. */
export function nombreDe(libro: Pick<Libro, "nombres">, cuenta: string): string {
  for (let c = cuenta; c; c = c.slice(0, -1)) if (libro.nombres.has(c)) return libro.nombres.get(c)!;
  return claseDe(cuenta);
}

/** Débito menos crédito de cada cuenta entre dos fechas; sin `desde`, desde el principio. */
export function saldos(libro: Libro, hasta: string, desde = ""): Map<string, number> {
  const s = new Map<string, number>();
  for (const a of libro.asientos) {
    if (a.fecha > hasta || a.fecha < desde) continue;
    for (const l of a.lineas) s.set(l.cuenta, centavos((s.get(l.cuenta) ?? 0) + l.debito - l.credito));
  }
  return s;
}
/** La suma de las cuentas que empiezan por alguno de esos códigos. */
export const sumaDe = (s: Map<string, number>, ...prefijos: string[]) =>
  centavos([...s].reduce((t, [c, v]) => (prefijos.some((p) => c.startsWith(p)) ? t + v : t), 0));
/* eslint-enable @typescript-eslint/no-explicit-any */
