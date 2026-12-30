import type { Database } from "sqlite";
import { diasHasta, hoy, sumarDias, verDia, verMes } from "../fechas";
import { EDADES, IVA, estadoCotizacion, estadoFactura, neto, verEstado } from "./comun";
import { NOTAS, SALDO, COBRADO } from "./ciclo";
import { CLASES_RETENCION, leerRetenciones, type TablaFiscal } from "./impuestos";
import { cotizacionesVivas, pendientes, porFacturar } from "./informes";
import { leerLibro, nombreDe, saldos, sumaDe, cuentaDeBanco, type Libro } from "./libro";
import { claseDe, esDebito } from "./puc";
import type { ColumnaInforme, FilaInforme, Informe, IdInforme } from "./catalogo";

/**
 * Los informes, todos con la misma forma: columnas y filas. Así cualquiera se filtra, se
 * agrupa, se guarda y se descarga igual. Los estados financieros salen del libro contable.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
export interface Pedido {
  desde: string;
  hasta: string;
  /** Una cuenta o su comienzo, para los auxiliares. */
  cuenta?: string;
}

const r2 = (n: number) => Math.round(n * 100) / 100;
const col = (id: string, titulo: string, tipo: ColumnaInforme["tipo"] = "texto", ancho = 18): ColumnaInforme => ({ id, titulo, tipo, ancho });
const plata = (id: string, titulo: string) => col(id, titulo, "plata", 17);
const unAnoAntes = (d: string) => (d.slice(5) === "02-29" ? `${Number(d.slice(0, 4)) - 1}-02-28` : `${Number(d.slice(0, 4)) - 1}${d.slice(4)}`);

const TERCERO = `
  LEFT JOIN acc_clients c ON i.type = 'emitted' AND i.third_party_id = c.id
  LEFT JOIN acc_suppliers s ON i.type = 'received' AND i.third_party_id = s.id`;
const NIT = "CASE WHEN i.type = 'emitted' THEN c.document_number ELSE s.document_number END AS nit, CASE WHEN i.type = 'emitted' THEN c.name ELSE s.name END AS tercero";

/* ── Los números que comparten varios ────────────────────────────────── */

/** Un periodo de resultados, de la venta a la utilidad. */
export function resultados(libro: Libro, desde: string, hasta: string) {
  const s = saldos(libro, hasta, desde);
  const ingreso = (...p: string[]) => -sumaDe(s, ...p);
  const ventas = r2(ingreso("41") + sumaDe(s, "4175"));
  const devoluciones = sumaDe(s, "4175");
  const costo = sumaDe(s, "6", "7");
  const bruta = r2(ventas - devoluciones - costo);
  const administracion = sumaDe(s, "51");
  const comerciales = sumaDe(s, "52");
  const operacional = r2(bruta - administracion - comerciales);
  const otros = r2(ingreso("4") - ingreso("41"));
  const financieros = r2(sumaDe(s, "5") - sumaDe(s, "51", "52", "54"));
  const antes = r2(operacional + otros - financieros);
  const renta = sumaDe(s, "54");
  return { s, ventas, devoluciones, costo, bruta, administracion, comerciales, operacional, otros, financieros, antes, renta, neta: r2(antes - renta) };
}

const NO_CORRIENTE = /^1[5-9]|^12/;
const EFECTIVO = /^(1105|1110|1120)/;

/** Activo, pasivo y patrimonio en una fecha. Los saldos al revés pasan al lado que les toca. */
export function situacion(libro: Libro, corte: string) {
  const s = saldos(libro, corte);
  const grupos: Record<"activoC" | "activoN" | "pasivoC" | "pasivoN" | "patrimonio", [string, string, number][]> = { activoC: [], activoN: [], pasivoC: [], pasivoN: [], patrimonio: [] };
  // El IVA de compras y el de ventas son una sola cuenta con la DIAN.
  const juntas = new Map<string, number>();
  for (const [c, v] of s) {
    if (!/^[123]/.test(c)) continue;
    const k = EFECTIVO.test(c) || c.startsWith("2105") ? c : c.slice(0, 4);
    juntas.set(k, r2((juntas.get(k) ?? 0) + v));
  }
  for (const [c, v] of [...juntas].sort(([a], [b]) => a.localeCompare(b))) {
    if (Math.abs(v) < 0.5) continue;
    const nombre = nombreDe(libro, c);
    if (c[0] === "3") grupos.patrimonio.push([c, nombre, -v]);
    else if (c === "2408" && v > 0) grupos.activoC.push([c, "IVA a favor", v]);
    else if (EFECTIVO.test(c) && v < 0) grupos.pasivoC.push([c, `${nombre} (en rojo)`, -v]);
    else if (c[0] === "1") grupos[NO_CORRIENTE.test(c) ? "activoN" : "activoC"].push([c, nombre, v]);
    else grupos[/largo plazo/i.test(nombre) || c.startsWith("2195") ? "pasivoN" : "pasivoC"].push([c, nombre, -v]);
  }
  const ano = corte.slice(0, 4);
  const del = resultados(libro, `${ano}-01-01`, corte).neta;
  const anteriores = resultados(libro, "", `${Number(ano) - 1}-12-31`).neta;
  if (Math.abs(anteriores) >= 0.5) grupos.patrimonio.push(["3705", "Resultados de años anteriores", anteriores]);
  if (Math.abs(del) >= 0.5) grupos.patrimonio.push(["3605", `Resultado de ${ano}`, del]);
  const suma = (...g: (keyof typeof grupos)[]) => r2(g.reduce((t, k) => t + grupos[k].reduce((a, x) => a + x[2], 0), 0));
  return { grupos, activo: suma("activoC", "activoN"), pasivo: suma("pasivoC", "pasivoN"), patrimonio: suma("patrimonio"), activoC: suma("activoC"), activoN: suma("activoN"), pasivoC: suma("pasivoC"), pasivoN: suma("pasivoN") };
}

export const efectivo = (libro: Libro, corte: string) => sumaDe(saldos(libro, corte), "1105", "1110", "1120");

const ACTIVIDADES: [RegExp, "operacion" | "inversion" | "financiacion", string][] = [
  [/^1305|^2805/, "operacion", "Cobros a clientes"],
  [/^42|^41/, "operacion", "Otros ingresos recibidos"],
  [/^22|^23(35|80)|^1330/, "operacion", "Pagos a proveedores"],
  [/^24|^236|^1355/, "operacion", "Impuestos y retenciones"],
  [/^25|^2370|^5105|^1365/, "operacion", "Personal"],
  [/^53/, "operacion", "Gastos bancarios e intereses"],
  [/^54/, "operacion", "Impuestos y retenciones"],
  [/^[567]/, "operacion", "Gastos y costos pagados"],
  [/^1[2568]/, "inversion", "Compra de equipos y activos"],
  [/^21/, "financiacion", "Préstamos recibidos y pagados"],
  [/^2355/, "financiacion", "Movimientos con los socios"],
  [/^3/, "financiacion", "Aportes y dividendos"],
];

/** Por dónde entró y salió la plata, con el método directo. */
export function flujo(libro: Libro, desde: string, hasta: string) {
  const filas = new Map<string, { actividad: string; concepto: string; valor: number }>();
  for (const a of libro.asientos) {
    if (a.fecha < desde || a.fecha > hasta || a.clase === "Saldos iniciales") continue;
    if (!a.lineas.some((l) => EFECTIVO.test(l.cuenta))) continue;
    for (const l of a.lineas) {
      if (EFECTIVO.test(l.cuenta)) continue;
      // La retención descontada de un pago no pasó por el banco: se resta de lo cobrado o pagado.
      const pago = a.clase.startsWith("Pago");
      const [, actividad, concepto] = pago ? [null, "operacion", a.clase === "Pago recibido" ? "Cobros a clientes" : "Pagos a proveedores"] : (ACTIVIDADES.find(([r]) => r.test(l.cuenta)) ?? [null, "operacion", "Otros"]);
      const k = `${actividad}:${concepto}`;
      const f = filas.get(k) ?? { actividad: actividad as string, concepto: concepto as string, valor: 0 };
      f.valor = r2(f.valor + l.credito - l.debito);
      filas.set(k, f);
    }
  }
  // El saldo con que se empezó puede estar escrito dentro del periodo: no es plata que entró.
  const apertura = libro.asientos.filter((a) => a.clase === "Saldos iniciales" && a.fecha >= desde && a.fecha <= hasta).reduce((t, a) => t + a.lineas.filter((l) => EFECTIVO.test(l.cuenta)).reduce((x, l) => x + l.debito - l.credito, 0), 0);
  return { filas: [...filas.values()].filter((f) => f.valor), inicial: r2(efectivo(libro, sumarDias(desde, -1)) + apertura), final: efectivo(libro, hasta) };
}

/* ── Armar cada informe ──────────────────────────────────────────────── */

type Hecho = Pick<Informe, "columnas" | "filas"> & { notas?: string[]; cuadre?: Informe["cuadre"] };
const titulo = (nombre: string): FilaInforme => ({ _tipo: "titulo", nombre });
const total = (nombre: string, resto: Record<string, number>, fuerte = false): FilaInforme => ({ _tipo: fuerte ? "total" : "subtotal", nombre, ...resto });

function estadoSituacion(libro: Libro, { hasta }: Pedido): Hecho {
  const antes = unAnoAntes(hasta);
  const a = situacion(libro, hasta);
  const b = situacion(libro, antes);
  const filas: FilaInforme[] = [];
  const bloque = (nombre: string, k: keyof typeof a.grupos) => {
    const codigos = [...new Map([...a.grupos[k], ...b.grupos[k]].map((x) => [x[0], x[1]]))].sort(([x], [y]) => x.localeCompare(y));
    if (!codigos.length) return;
    filas.push(titulo(nombre));
    const de = (g: [string, string, number][], c: string) => g.find((x) => x[0] === c)?.[2] ?? 0;
    for (const [c, n] of codigos) filas.push({ _nivel: 1, codigo: c, nombre: n, valor: de(a.grupos[k], c), antes: de(b.grupos[k], c), _enlace: `?ver=auxiliar&cuenta=${c}` });
  };
  bloque("Activo corriente", "activoC");
  filas.push(total("Total activo corriente", { valor: a.activoC, antes: b.activoC }));
  bloque("Activo no corriente", "activoN");
  filas.push(total("Total activo", { valor: a.activo, antes: b.activo }, true));
  bloque("Pasivo corriente", "pasivoC");
  bloque("Pasivo no corriente", "pasivoN");
  filas.push(total("Total pasivo", { valor: a.pasivo, antes: b.pasivo }));
  bloque("Patrimonio", "patrimonio");
  filas.push(total("Total patrimonio", { valor: a.patrimonio, antes: b.patrimonio }), total("Total pasivo y patrimonio", { valor: r2(a.pasivo + a.patrimonio), antes: r2(b.pasivo + b.patrimonio) }, true));
  const dif = r2(a.activo - a.pasivo - a.patrimonio);
  return {
    columnas: [col("codigo", "Cuenta", "texto", 10), col("nombre", "Concepto", "texto", 44), plata("valor", verDia(hasta)), plata("antes", verDia(antes))],
    filas,
    cuadre: { bien: Math.abs(dif) < 1, texto: Math.abs(dif) < 1 ? "Cuadra: lo que tiene la empresa es igual a lo que debe más su patrimonio." : `No cuadra por ${dif}. Avísale a tu contador.` },
  };
}

function estadoResultados(libro: Libro, { desde, hasta }: Pedido): Hecho {
  const a = resultados(libro, desde, hasta);
  const b = resultados(libro, unAnoAntes(desde), unAnoAntes(hasta));
  const filas: FilaInforme[] = [];
  const detalle = (signo: 1 | -1, si: (c: string) => boolean) => {
    const codigos = [...new Set([...a.s.keys(), ...b.s.keys()].filter(si).map((c) => c.slice(0, 4)))].sort();
    for (const c of codigos) {
      const de = (s: Map<string, number>) => r2(signo * sumaDe(s, c) || 0);
      if (de(a.s) || de(b.s)) filas.push({ _nivel: 1, codigo: c, nombre: nombreDe(libro, c), valor: de(a.s), antes: de(b.s), _enlace: `?ver=auxiliar&cuenta=${c}` });
    }
  };
  const suma = (nombre: string, k: keyof typeof a, fuerte = false) => filas.push(total(nombre, { valor: a[k] as number, antes: b[k] as number }, fuerte));
  filas.push(titulo("Ingresos por ventas"));
  detalle(-1, (c) => c.startsWith("41"));
  filas.push(titulo("Costos"));
  detalle(1, (c) => /^[67]/.test(c));
  suma("Utilidad bruta", "bruta");
  filas.push(titulo("Gastos de operación"));
  detalle(1, (c) => /^5[12]/.test(c));
  suma("Utilidad de la operación", "operacional");
  if (a.otros || b.otros || a.financieros || b.financieros) {
    filas.push(titulo("Otros ingresos y gastos"));
    detalle(-1, (c) => /^4[^1]/.test(c));
    detalle(-1, (c) => /^5[^124]/.test(c));
  }
  suma("Utilidad antes de impuestos", "antes");
  detalle(1, (c) => c.startsWith("54"));
  suma(a.neta < 0 ? "Pérdida del periodo" : "Utilidad del periodo", "neta", true);
  return {
    columnas: [col("codigo", "Cuenta", "texto", 10), col("nombre", "Concepto", "texto", 44), plata("valor", "Este periodo"), plata("antes", "Un año antes")],
    filas,
    notas: a.renta ? [] : ["El impuesto de renta no está incluido: lo calcula y lo registra el contador."],
  };
}

function flujoEfectivo(libro: Libro, { desde, hasta }: Pedido): Hecho {
  const f = flujo(libro, desde, hasta);
  const filas: FilaInforme[] = [];
  let neto = 0;
  for (const [k, nombre] of [["operacion", "Operación"], ["inversion", "Inversión"], ["financiacion", "Financiación"]]) {
    const suyas = f.filas.filter((x) => x.actividad === k);
    const t = r2(suyas.reduce((s, x) => s + x.valor, 0));
    neto = r2(neto + t);
    filas.push(titulo(nombre), ...suyas.map((x) => ({ _nivel: 1, nombre: x.concepto, valor: x.valor })), total(`Efectivo de ${nombre.toLowerCase()}`, { valor: t }));
  }
  filas.push(total("Cambio en el efectivo", { valor: neto }), total("Efectivo al empezar", { valor: f.inicial }), total("Efectivo al terminar", { valor: f.final }, true));
  const dif = r2(f.inicial + neto - f.final);
  return { columnas: [col("nombre", "Concepto", "texto", 46), plata("valor", "Valor")], filas, cuadre: { bien: Math.abs(dif) < 1, texto: Math.abs(dif) < 1 ? "Cuadra con el saldo de caja y bancos." : `Hay ${dif} de diferencia con caja y bancos.` } };
}

function cambiosPatrimonio(libro: Libro, { desde, hasta }: Pedido): Hecho {
  const antes = new Map(situacion(libro, sumarDias(desde, -1)).grupos.patrimonio.map((x) => [x[0], x]));
  const ahora = new Map(situacion(libro, hasta).grupos.patrimonio.map((x) => [x[0], x]));
  const filas: FilaInforme[] = [...new Set([...antes.keys(), ...ahora.keys()])].sort().map((c) => {
    const i = antes.get(c)?.[2] ?? 0;
    const f = ahora.get(c)?.[2] ?? 0;
    return { codigo: c, nombre: (ahora.get(c) ?? antes.get(c))![1], inicial: i, cambio: r2(f - i), final: f };
  });
  const s = (k: string) => r2(filas.reduce((t, x) => t + Number(x[k]), 0));
  filas.push(total("Total patrimonio", { inicial: s("inicial"), cambio: s("cambio"), final: s("final") }, true));
  return { columnas: [col("codigo", "Cuenta", "texto", 10), col("nombre", "Concepto", "texto", 40), plata("inicial", "Al empezar"), plata("cambio", "Cambio"), plata("final", "Al terminar")], filas };
}

function balancePrueba(libro: Libro, { desde, hasta }: Pedido): Hecho {
  const antes = saldos(libro, sumarDias(desde, -1));
  const mov = new Map<string, [number, number]>();
  for (const a of libro.asientos) {
    if (a.fecha < desde || a.fecha > hasta) continue;
    for (const l of a.lineas) {
      const m = mov.get(l.cuenta) ?? [0, 0];
      mov.set(l.cuenta, [m[0] + l.debito, m[1] + l.credito]);
    }
  }
  const filas: FilaInforme[] = [...new Set([...antes.keys(), ...mov.keys()])].sort().map((c) => {
    const i = antes.get(c) ?? 0;
    const [d, h] = mov.get(c) ?? [0, 0];
    return { codigo: c, nombre: nombreDe(libro, c), clase: claseDe(c), inicial: r2(i), debito: r2(d), credito: r2(h), final: r2(i + d - h), _enlace: `?ver=auxiliar&cuenta=${c}` };
  });
  const s = (k: string) => r2(filas.reduce((t, x) => t + Number(x[k]), 0));
  const bien = Math.abs(s("debito") - s("credito")) < 1 && Math.abs(s("final")) < 1;
  if (filas.length) filas.push(total("Sumas iguales", { inicial: s("inicial"), debito: s("debito"), credito: s("credito"), final: s("final") }, true));
  return {
    columnas: [col("codigo", "Cuenta", "texto", 10), col("nombre", "Nombre", "texto", 40), col("clase", "Clase", "texto", 12), plata("inicial", "Saldo inicial"), plata("debito", "Débitos"), plata("credito", "Créditos"), plata("final", "Saldo final")],
    filas,
    cuadre: { bien, texto: bien ? "Débitos y créditos son iguales." : "Los débitos y los créditos no son iguales." },
    notas: ["Los saldos en negativo son de cuentas de naturaleza crédito: pasivos, patrimonio e ingresos."],
  };
}

const asientosDe = (libro: Libro, { desde, hasta }: Pedido) => libro.asientos.filter((a) => a.fecha >= desde && a.fecha <= hasta);

function libroDiario(libro: Libro, p: Pedido): Hecho {
  return {
    columnas: [col("fecha", "Fecha", "fecha", 12), col("clase", "Comprobante", "texto", 18), col("numero", "Número", "texto", 16), col("cuenta", "Cuenta", "texto", 10), col("nombre", "Nombre de la cuenta", "texto", 34), col("tercero", "Tercero", "texto", 28), col("nit", "NIT", "texto", 14), col("detalle", "Detalle", "texto", 36), plata("debito", "Débito"), plata("credito", "Crédito")],
    filas: asientosDe(libro, p).flatMap((a) => a.lineas.map((l) => ({ fecha: a.fecha, clase: a.clase, numero: a.numero, cuenta: l.cuenta, nombre: nombreDe(libro, l.cuenta), tercero: a.tercero, nit: a.nit, detalle: l.detalle || a.detalle, debito: l.debito, credito: l.credito, _enlace: a.enlace }))),
  };
}

function auxiliar(libro: Libro, p: Pedido): Hecho {
  const corre = saldos(libro, sumarDias(p.desde, -1));
  const suya = (c: string) => !p.cuenta || c.startsWith(p.cuenta);
  const filas = asientosDe(libro, p)
    .flatMap((a) => a.lineas.filter((l) => suya(l.cuenta)).map((l) => ({ a, l })))
    .sort((x, y) => x.l.cuenta.localeCompare(y.l.cuenta) || x.a.fecha.localeCompare(y.a.fecha))
    .map(({ a, l }) => {
      const s = r2((corre.get(l.cuenta) ?? 0) + l.debito - l.credito);
      corre.set(l.cuenta, s);
      return { cuenta: `${l.cuenta} ${nombreDe(libro, l.cuenta)}`, fecha: a.fecha, clase: a.clase, numero: a.numero, tercero: a.tercero, nit: a.nit, detalle: l.detalle || a.detalle, debito: l.debito, credito: l.credito, saldo: esDebito(l.cuenta) ? s : r2(-s), _enlace: a.enlace };
    });
  return {
    columnas: [col("cuenta", "Cuenta", "texto", 34), col("fecha", "Fecha", "fecha", 12), col("clase", "Comprobante", "texto", 18), col("numero", "Número", "texto", 16), col("tercero", "Tercero", "texto", 28), col("nit", "NIT", "texto", 14), col("detalle", "Detalle", "texto", 34), plata("debito", "Débito"), plata("credito", "Crédito"), plata("saldo", "Saldo")],
    filas,
    notas: p.cuenta ? [`Solo la cuenta ${p.cuenta} ${nombreDe(libro, p.cuenta)}.`] : [],
  };
}

async function cartera(db: Database, tipo: "emitted" | "received"): Promise<Hecho> {
  const quien = tipo === "emitted" ? "Cliente" : "Proveedor";
  const filas = (await pendientes(db)).filter((f) => f.type === tipo);
  return {
    columnas: [col("tercero", quien, "texto", 32), col("nit", "NIT", "texto", 15), col("numero", "Factura", "texto", 16), col("emision", "Emisión", "fecha", 12), col("vence", "Vence", "fecha", 12), col("dias", "Días vencida", "numero", 13), col("tramo", "Edad", "texto", 18), col("moneda", "Moneda", "texto", 9), plata("total", "Total"), plata("saldo", "Saldo")],
    filas: filas.map((f) => ({ tercero: f.tercero ?? "Sin nombre", nit: f.nit ?? "", numero: f.number, emision: f.issue_date.slice(0, 10), vence: f.due_date.slice(0, 10), dias: Math.max(0, -f.dias), tramo: EDADES[f.tramo], moneda: f.currency || "COP", total: f.total, saldo: r2(f.saldo), _enlace: `/admin/accounting/facturacion?factura=${f.id}&tipo=${f.type}` })),
    notas: ["Lo pendiente hoy, sin importar el periodo."],
  };
}

async function facturas(db: Database, tipo: "emitted" | "received", p: Pedido): Promise<Hecho> {
  const recibidas = tipo === "received";
  const filas = await db.all(
    `SELECT i.*, ${NIT}, a.name AS categoria, (${NOTAS}) AS notas, (${COBRADO} WHERE p.invoice_id = i.id) AS pagado, ${SALDO} AS saldo
     FROM acc_invoices i ${TERCERO} LEFT JOIN acc_accounts a ON a.id = i.account_id
     WHERE i.type = ? AND i.status NOT IN ('Borrador', 'Anulada') AND substr(i.issue_date, 1, 10) BETWEEN ? AND ? ORDER BY i.issue_date, i.id`,
    [tipo, p.desde, p.hasta],
  );
  return {
    columnas: [
      col("fecha", "Fecha", "fecha", 12), col("mes", "Mes", "texto", 16), col("numero", "Factura", "texto", 16), col("tercero", recibidas ? "Proveedor" : "Cliente", "texto", 32), col("nit", "NIT", "texto", 15),
      ...(recibidas ? [col("categoria", "Categoría", "texto", 28)] : []), col("moneda", "Moneda", "texto", 9),
      plata("base", "Antes de IVA"), plata("iva", "IVA"), plata("total", "Total"), plata("retenido", "Retenciones"), plata("notas", "Notas crédito"), plata("pagado", recibidas ? "Pagado" : "Cobrado"), plata("saldo", "Saldo"), col("estado", "Estado", "texto", 18),
    ],
    filas: filas.map((f) => ({
      fecha: f.issue_date.slice(0, 10), mes: verMes(f.issue_date.slice(0, 7)), numero: f.number, tercero: f.tercero ?? "Sin nombre", nit: f.nit ?? "", categoria: f.categoria ?? "Sin categoría", moneda: f.currency || "COP",
      base: r2(f.total - f.tax_total), iva: f.tax_total, total: f.total, retenido: f.retenido || 0, notas: f.notas, pagado: f.pagado, saldo: ["Pagada", "Acreditada"].includes(f.status) ? 0 : Math.max(0, r2(f.saldo)),
      estado: verEstado(estadoFactura(f), recibidas), _enlace: `/admin/accounting/facturacion?factura=${f.id}&tipo=${tipo}`,
    })),
  };
}

async function porTercero(db: Database, tipo: "emitted" | "received", p: Pedido): Promise<Hecho> {
  const { filas } = await facturas(db, tipo, p);
  const por = new Map<string, any>();
  for (const f of filas) {
    const k = `${f.tercero}|${f.moneda}`;
    const x = por.get(k) ?? { tercero: f.tercero, nit: f.nit, moneda: f.moneda, cuantas: 0, base: 0, iva: 0, total: 0, notas: 0, pagado: 0, saldo: 0 };
    x.cuantas++;
    for (const c of ["base", "iva", "total", "notas", "pagado", "saldo"]) x[c] = r2(x[c] + Number(f[c]));
    por.set(k, x);
  }
  const suma = [...por.values()].reduce((t, x) => t + x.total, 0);
  return {
    columnas: [col("tercero", tipo === "emitted" ? "Cliente" : "Proveedor", "texto", 34), col("nit", "NIT", "texto", 15), col("cuantas", "Facturas", "numero", 10), col("moneda", "Moneda", "texto", 9), plata("base", "Antes de IVA"), plata("iva", "IVA"), plata("total", "Total"), col("parte", "% del total", "pct", 11), plata("notas", "Notas crédito"), plata("pagado", tipo === "emitted" ? "Cobrado" : "Pagado"), plata("saldo", "Saldo")],
    filas: [...por.values()].sort((a, b) => b.total - a.total).map((x) => ({ ...x, parte: suma ? r2((x.total / suma) * 100) : 0 })),
  };
}

async function iva(db: Database, p: Pedido): Promise<Hecho> {
  const facturas = await db.all(
    `SELECT i.id, i.type, i.number, i.issue_date, i.discount, i.trm, i.currency, ${NIT} FROM acc_invoices i ${TERCERO}
     WHERE i.status NOT IN ('Borrador', 'Anulada') AND substr(i.issue_date, 1, 10) BETWEEN ? AND ? ORDER BY i.issue_date, i.id`,
    [p.desde, p.hasta],
  );
  const [renglones, notas] = await Promise.all([
    db.all("SELECT * FROM acc_invoice_items WHERE invoice_id IN (SELECT id FROM acc_invoices WHERE substr(issue_date, 1, 10) BETWEEN ? AND ?)", [p.desde, p.hasta]),
    db.all(`SELECT n.*, i.type, i.trm, i.currency, ${NIT} FROM acc_notas n JOIN acc_invoices i ON i.id = n.invoice_id ${TERCERO} WHERE n.estado = 'Vigente' AND n.fecha BETWEEN ? AND ?`, [p.desde, p.hasta]),
  ]);
  const pesos = (x: any) => (!x.currency || x.currency === "COP" ? 1 : Number(x.trm) || 0);
  const lado = (t: string) => (t === "emitted" ? "Ventas (IVA generado)" : "Compras (IVA descontable)");
  const filas: FilaInforme[] = [];
  for (const f of facturas) {
    const por = new Map<string, [number, number]>();
    for (const r of renglones.filter((x) => x.invoice_id === f.id)) {
      const t = String(r.tax_id ?? "");
      const nombre = t === "3" ? "Excluido" : t === "4" ? "Exento" : t ? `${IVA[t]}%` : "Sin IVA";
      const base = neto(r) * (1 - (f.discount || 0) / 100) * pesos(f);
      const x = por.get(nombre) ?? [0, 0];
      por.set(nombre, [x[0] + base, x[1] + (base * (IVA[t] ?? 0)) / 100]);
    }
    for (const [tarifa, [base, v]] of por) filas.push({ lado: lado(f.type), tarifa, fecha: f.issue_date.slice(0, 10), numero: f.number, tercero: f.tercero ?? "", nit: f.nit ?? "", base: r2(base), iva: r2(v), _enlace: `/admin/accounting/facturacion?factura=${f.id}&tipo=${f.type}` });
  }
  for (const n of notas) filas.push({ lado: lado(n.type), tarifa: "Nota crédito", fecha: n.fecha, numero: n.numero, tercero: n.tercero ?? "", nit: n.nit ?? "", base: r2(-n.base * pesos(n)), iva: r2(-n.iva * pesos(n)) });
  const suma = (t: string) => r2(filas.filter((f) => f.lado === lado(t)).reduce((s, f) => s + Number(f.iva), 0));
  const [g, d] = [suma("emitted"), suma("received")];
  return {
    columnas: [col("lado", "De qué lado", "texto", 26), col("tarifa", "Tarifa", "texto", 13), col("fecha", "Fecha", "fecha", 12), col("numero", "Documento", "texto", 16), col("tercero", "Tercero", "texto", 32), col("nit", "NIT", "texto", 15), plata("base", "Base"), plata("iva", "IVA")],
    filas,
    notas: [`IVA cobrado ${g.toLocaleString("es-CO")} menos IVA pagado ${d.toLocaleString("es-CO")}: ${g >= d ? "por pagar" : "a favor"} ${Math.abs(r2(g - d)).toLocaleString("es-CO")}, antes de ReteIVA y saldos anteriores.`],
  };
}

async function retenciones(db: Database, p: Pedido): Promise<Hecho> {
  const [facturas, pagos] = await Promise.all([
    db.all(`SELECT i.*, ${NIT} FROM acc_invoices i ${TERCERO} WHERE i.retenido > 0 AND i.status NOT IN ('Borrador', 'Anulada') AND substr(i.issue_date, 1, 10) BETWEEN ? AND ? ORDER BY i.issue_date`, [p.desde, p.hasta]),
    db.all(`SELECT p.date, p.withheld, i.id, i.type, i.number, i.trm, i.currency, ${NIT} FROM acc_payments p JOIN acc_invoices i ON i.id = p.invoice_id ${TERCERO} WHERE p.withheld > 0 AND substr(p.date, 1, 10) BETWEEN ? AND ?`, [p.desde, p.hasta]),
  ]);
  const lado = (t: string) => (t === "emitted" ? "Nos retuvieron (a favor)" : "Retuvimos (por pagar)");
  const pesos = (x: any) => (!x.currency || x.currency === "COP" ? 1 : Number(x.trm) || 0);
  const filas: FilaInforme[] = [
    ...facturas.flatMap((f) => leerRetenciones(f.retenciones).map((r) => ({ lado: lado(f.type), clase: CLASES_RETENCION[r.clase], concepto: r.concepto, fecha: f.issue_date.slice(0, 10), numero: f.number, tercero: f.tercero ?? "", nit: f.nit ?? "", base: r2(r.base * pesos(f)), tarifa: r.tarifa, valor: r2(r.valor * pesos(f)), _enlace: `/admin/accounting/facturacion?factura=${f.id}&tipo=${f.type}` }))),
    ...pagos.map((x) => ({ lado: lado(x.type), clase: "Descontada en el pago", concepto: "Sin discriminar", fecha: x.date.slice(0, 10), numero: x.number, tercero: x.tercero ?? "", nit: x.nit ?? "", base: null, tarifa: null, valor: r2(x.withheld * pesos(x)), _enlace: `/admin/accounting/facturacion?factura=${x.id}&tipo=${x.type}` })),
  ];
  return {
    columnas: [col("lado", "De qué lado", "texto", 26), col("clase", "Retención", "texto", 24), col("concepto", "Concepto", "texto", 34), col("fecha", "Fecha", "fecha", 12), col("numero", "Factura", "texto", 16), col("tercero", "Tercero", "texto", 32), col("nit", "NIT", "texto", 15), plata("base", "Base"), col("tarifa", "Tarifa", "pct", 9), plata("valor", "Valor")],
    filas,
    notas: pagos.length ? ["Las retenciones descontadas en un pago no dicen de qué clase son: pásalas a la factura para que el contador las pueda declarar."] : [],
  };
}

function terceros(libro: Libro, p: Pedido): Hecho {
  const por = new Map<string, any>();
  for (const a of asientosDe(libro, p)) {
    for (const l of a.lineas) {
      if (!/^([4567]|135|236)/.test(l.cuenta)) continue;
      const cuenta = l.cuenta.slice(0, 4);
      const k = `${a.nit}|${a.tercero}|${cuenta}`;
      const x = por.get(k) ?? { nit: a.nit, tercero: a.tercero || "Sin tercero", cuenta, nombre: nombreDe(libro, cuenta), valor: 0 };
      x.valor = r2(x.valor + (esDebito(cuenta) ? l.debito - l.credito : l.credito - l.debito));
      por.set(k, x);
    }
  }
  return {
    columnas: [col("nit", "NIT", "texto", 15), col("tercero", "Tercero", "texto", 34), col("cuenta", "Cuenta", "texto", 9), col("nombre", "Concepto", "texto", 36), plata("valor", "Valor")],
    filas: [...por.values()].filter((x) => x.valor).sort((a, b) => a.tercero.localeCompare(b.tercero, "es") || a.cuenta.localeCompare(b.cuenta)),
    notas: ["Sirve de base para la información exógena. El formato y los topes de cada año los aplica el contador."],
  };
}

async function movimientos(db: Database, p: Pedido): Promise<Hecho> {
  const filas = await db.all(
    `SELECT t.*, a.name AS categoria, b.nombre AS banco FROM acc_transactions t LEFT JOIN acc_accounts a ON a.id = t.account_id LEFT JOIN acc_bancos b ON b.id = t.banco_id
     WHERE t.status != 'Anulado' AND substr(t.date, 1, 10) BETWEEN ? AND ? ORDER BY t.date, t.id`,
    [p.desde, p.hasta],
  );
  return {
    columnas: [col("fecha", "Fecha", "fecha", 12), col("mes", "Mes", "texto", 16), col("tipo", "Tipo", "texto", 11), col("concepto", "Concepto", "texto", 42), col("categoria", "Categoría", "texto", 30), col("banco", "Cuenta", "texto", 24), col("medio", "Medio", "texto", 16), col("estado", "Estado", "texto", 13), col("moneda", "Moneda", "texto", 9), plata("entro", "Entró"), plata("salio", "Salió")],
    filas: filas.map((m) => ({ fecha: m.date.slice(0, 10), mes: verMes(m.date.slice(0, 7)), tipo: m.type, concepto: m.description, categoria: m.categoria ?? (m.type === "Traslado" ? "" : "Sin categoría"), banco: m.banco ?? "", medio: m.payment_method ?? "", estado: m.status, moneda: m.currency || "COP", entro: m.type === "Ingreso" ? m.amount : 0, salio: m.type === "Egreso" ? m.amount : 0, _enlace: `/admin/accounting/ingresos-egresos?movimiento=${m.id}` })),
  };
}

/** Las próximas doce semanas, con lo que ya se sabe que entra y sale. */
export async function proyeccion(db: Database, libro: Libro) {
  const [abiertas, porHacer, cotizaciones] = await Promise.all([pendientes(db), db.all("SELECT type, date, amount FROM acc_transactions WHERE status = 'Pendiente' AND currency = 'COP' AND type != 'Traslado'"), cotizacionesVivas(db)]);
  const hechos = [
    ...abiertas.filter((f) => (f.currency || "COP") === "COP").map((f) => ({ dias: f.dias, v: f.type === "emitted" ? f.saldo : -f.saldo })),
    ...porHacer.map((m) => ({ dias: diasHasta(m.date), v: m.type === "Ingreso" ? m.amount : -m.amount })),
  ];
  let saldo = efectivo(libro, hoy());
  const semanas = Array.from({ length: 12 }, (_, i) => {
    // Lo vencido se espera en la primera semana.
    const suyos = hechos.filter((h) => (i === 0 ? h.dias < 7 : h.dias >= i * 7 && h.dias < (i + 1) * 7));
    const entra = r2(suyos.filter((h) => h.v > 0).reduce((s, h) => s + h.v, 0));
    const sale = r2(-suyos.filter((h) => h.v < 0).reduce((s, h) => s + h.v, 0));
    saldo = r2(saldo + entra - sale);
    return { semana: `${verDia(sumarDias(hoy(), i * 7))} al ${verDia(sumarDias(hoy(), i * 7 + 6))}`, entra, sale, saldo };
  });
  return { semanas, porFacturar: cotizaciones.filter((q) => porFacturar(q) && (q.currency || "COP") === "COP").reduce((s, q) => s + (q.total * (100 - q.invoiced_pct)) / 100, 0) };
}

async function cotizaciones(db: Database, p: Pedido): Promise<Hecho> {
  const filas = await db.all(
    `SELECT q.*, c.name AS cliente, (SELECT COALESCE(SUM(i.quote_pct), 0) FROM acc_invoices i WHERE i.quote_id = q.id AND i.status != 'Anulada') AS facturado
     FROM acc_quotes q LEFT JOIN acc_clients c ON c.id = q.client_id WHERE q.status != 'Anulada' AND substr(q.issue_date, 1, 10) BETWEEN ? AND ? ORDER BY q.issue_date, q.id`,
    [p.desde, p.hasta],
  );
  return {
    columnas: [col("fecha", "Fecha", "fecha", 12), col("numero", "Cotización", "texto", 16), col("cliente", "Cliente", "texto", 32), col("vence", "Válida hasta", "fecha", 13), col("estado", "Estado", "texto", 13), col("moneda", "Moneda", "texto", 9), plata("base", "Antes de IVA"), plata("total", "Total"), col("facturado", "% facturado", "pct", 12)],
    filas: filas.map((q) => ({ fecha: q.issue_date.slice(0, 10), numero: q.number, cliente: q.cliente ?? "", vence: q.expiry_date.slice(0, 10), estado: verEstado(estadoCotizacion(q)), moneda: q.currency || "COP", base: r2(q.total - q.tax_total), total: q.total, facturado: r2(q.facturado), _enlace: `/admin/accounting/cotizaciones?cotizacion=${q.id}` })),
  };
}

function bancos(libro: Libro, lista: any[], p: Pedido): Hecho {
  const antes = saldos(libro, sumarDias(p.desde, -1));
  const filas: FilaInforme[] = lista.map((b) => {
    const c = cuentaDeBanco(b);
    let entro = 0;
    let salio = 0;
    for (const a of asientosDe(libro, p)) for (const l of a.lineas) if (l.cuenta === c) { entro += l.debito; salio += l.credito; }
    const i = antes.get(c) ?? 0;
    return { nombre: b.nombre, numero: b.numero, inicial: r2(i), entro: r2(entro), salio: r2(salio), final: r2(i + entro - salio), _enlace: `?ver=auxiliar&cuenta=${c}` };
  });
  const s = (k: string) => r2(filas.reduce((t, x) => t + Number(x[k]), 0));
  filas.push(total("Total", { inicial: s("inicial"), entro: s("entro"), salio: s("salio"), final: s("final") }, true));
  return { columnas: [col("nombre", "Cuenta", "texto", 32), col("numero", "Número", "texto", 18), plata("inicial", "Saldo inicial"), plata("entro", "Entró"), plata("salio", "Salió"), plata("final", "Saldo final")], filas };
}

export async function armarInforme(db: Database, id: IdInforme, p: Pedido, tabla?: TablaFiscal, listo?: Libro): Promise<Hecho & { avisos: Libro["avisos"] }> {
  const libro = listo ?? (await leerLibro(db, tabla));
  const hecho = await (async (): Promise<Hecho> => {
    switch (id) {
      case "situacion": return estadoSituacion(libro, p);
      case "resultados": return estadoResultados(libro, p);
      case "flujo": return flujoEfectivo(libro, p);
      case "patrimonio": return cambiosPatrimonio(libro, p);
      case "prueba": return balancePrueba(libro, p);
      case "diario": return libroDiario(libro, p);
      case "auxiliar": return auxiliar(libro, p);
      case "terceros": return terceros(libro, p);
      case "bancos": return bancos(libro, await db.all("SELECT * FROM acc_bancos ORDER BY id"), p);
      case "cobrar": return cartera(db, "emitted");
      case "pagar": return cartera(db, "received");
      case "ventas": return facturas(db, "emitted", p);
      case "compras": return facturas(db, "received", p);
      case "clientes": return porTercero(db, "emitted", p);
      case "proveedores": return porTercero(db, "received", p);
      case "iva": return iva(db, p);
      case "retenciones": return retenciones(db, p);
      case "movimientos": return movimientos(db, p);
      case "cotizaciones": return cotizaciones(db, p);
      case "proyeccion": {
        const x = await proyeccion(db, libro);
        return {
          columnas: [col("semana", "Semana", "texto", 34), plata("entra", "Entraría"), plata("sale", "Saldría"), plata("saldo", "Quedaría")],
          filas: x.semanas,
          notas: ["Parte del saldo de hoy y suma las facturas en su fecha de vencimiento y los movimientos pendientes. Lo vencido va en la primera semana.", ...(x.porFacturar ? [`Aparte hay ${Math.round(x.porFacturar).toLocaleString("es-CO")} en cotizaciones aceptadas por facturar.`] : [])],
        };
      }
    }
  })();
  return { ...hecho, avisos: libro.avisos };
}
/* eslint-enable @typescript-eslint/no-explicit-any */
