import ExcelJS from "exceljs";
import { getDB } from "../db";
import { currentVertical } from "../vertical";
import { estadoCotizacion, estadoFactura } from "./comun";
import { COBRADO, SALDO } from "./ciclo";
import { digito, responsabilidades } from "./impuestos";
import { Aviso, anotar, cuerpo, enTransaccion, responder, type Contexto } from "./servidor";

/**
 * Clientes y proveedores.
 *
 * Son la misma ficha con dos campos distintos y tenían las rutas copiadas. Aquí se arman una
 * vez; cada ruta dice de cuál de los dos habla.
 */
interface Clase {
  tabla: "acc_clients" | "acc_suppliers";
  campos: string[];
  uno: string;
  /** El tipo de factura que los une a la contabilidad. */
  factura: "emitted" | "received";
}

const COMUNES = ["name", "document_type", "document_number", "dv", "persona", "responsabilidades", "email", "phone", "contacto", "address", "ciudad", "municipio", "ciiu"];

export const CLIENTES: Clase = { tabla: "acc_clients", campos: [...COMUNES, "tax_regime", "notes"], uno: "cliente", factura: "emitted" };
export const PROVEEDORES: Clase = {
  tabla: "acc_suppliers",
  campos: [...COMUNES, "category", "bank_account", "notes"],
  uno: "proveedor",
  factura: "received",
};

/** «900.123.456-7» y «900123456 7» son el mismo NIT. */
const soloDigitos = (v: unknown) => String(v ?? "").replace(/[^0-9a-z]/gi, "").toLowerCase();
/** Una ficha vieja puede tener el dígito de verificación dentro del número. */
export const sinDv = (v: unknown) => {
  const n = soloDigitos(v);
  return /^\d{10}$/.test(n) && /-/.test(String(v)) && digito(n.slice(0, -1)) === Number(n.at(-1)) ? n.slice(0, -1) : n;
};
const llano = (v: unknown) => String(v ?? "").trim().toLowerCase();

/* eslint-disable @typescript-eslint/no-explicit-any */
function limpiar(clase: Clase, d: Record<string, any>, base: Record<string, any> = {}) {
  const ficha = Object.fromEntries(clase.campos.map((c) => [c, String(d[c] ?? base[c] ?? "").trim()]));
  if (ficha.name.length < 2) throw new Aviso("Escribe el nombre o la razón social.");
  if (ficha.email && !/^\S+@\S+\.\S+$/.test(ficha.email)) throw new Aviso("El correo no está bien escrito.");
  // «900.123.456-7» trae el dígito de verificación pegado; si cuadra, va en su casilla.
  if ((ficha.document_type || "NIT") === "NIT") {
    const n = ficha.document_number.replace(/\D/g, "");
    if (/-\s*\d$/.test(ficha.document_number) && digito(n.slice(0, -1)) === Number(n.at(-1))) [ficha.document_number, ficha.dv] = [n.slice(0, -1), n.slice(-1)];
    else if (/^\d{9}$/.test(n) && !ficha.dv) ficha.dv = String(digito(n) ?? "");
  }
  ficha.responsabilidades = responsabilidades(ficha.responsabilidades).join(",");
  if (!["juridica", "natural"].includes(ficha.persona)) ficha.persona = "";
  return ficha;
}

/** Dos fichas con el mismo NIT parten en dos la cartera de una sola empresa. */
async function exigirUnico(db: Awaited<ReturnType<typeof getDB>>, clase: Clase, numero: string, salvo: number | string = 0) {
  const digitos = sinDv(numero);
  if (!digitos) return;
  const filas = await db.all(`SELECT id, name, document_number, is_active FROM ${clase.tabla} WHERE document_number != '' AND id != ?`, [salvo]);
  const otro = filas.find((f) => sinDv(f.document_number) === digitos);
  if (otro) {
    throw new Aviso(`Ese documento ya es de ${otro.name}${otro.is_active ? "" : ", que está entre los inactivos"}.`, 409);
  }
}

/** Todos, con lo que tienen pendiente. */
export const listar = (clase: Clase) =>
  responder(`No se pudieron cargar los ${clase.uno === "cliente" ? "clientes" : "proveedores"}.`, async () => {
    const db = await getDB();
    const [filas, abiertas] = await Promise.all([
      db.all(`SELECT * FROM ${clase.tabla} ORDER BY name COLLATE NOCASE`),
      db.all(
        `SELECT i.third_party_id AS id, i.currency, SUM(${SALDO}) AS balance
         FROM acc_invoices i WHERE i.type = ? AND i.status NOT IN ('Borrador', 'Pagada', 'Anulada') GROUP BY i.third_party_id, i.currency`,
        [clase.factura],
      ),
    ]);
    return filas.map((f) => ({ ...f, saldos: abiertas.filter((a) => a.id === f.id && a.balance >= 1) }));
  });

export async function crearTercero(clase: Clase, d: Record<string, any>) {
  const ficha = limpiar(clase, d);
  return enTransaccion(async (db) => {
    await exigirUnico(db, clase, ficha.document_number);
    const { lastID } = await db.run(
      `INSERT INTO ${clase.tabla} (${clase.campos.join(", ")}) VALUES (${clase.campos.map(() => "?").join(", ")})`,
      clase.campos.map((c) => ficha[c]),
    );
    if (clase === CLIENTES) await db.run("UPDATE acc_clients SET marca = ? WHERE id = ?", [currentVertical(), lastID]);
    return { id: lastID!, name: ficha.name, ...ficha };
  });
}

export const crear = (clase: Clase) =>
  responder(`No se pudo crear el ${clase.uno}.`, async (req) => {
    if (req.headers.get("content-type")?.includes("multipart/form-data")) return importar(clase, req);
    return crearTercero(clase, await cuerpo(req));
  });

/** La ficha con su historia: qué se le ha cotizado, qué se le ha facturado y qué falta. */
export const abrir = (clase: Clase) =>
  responder(`No se pudo abrir el ${clase.uno}.`, async (_req, { params }: Contexto) => {
    const { id } = await params;
    const db = await getDB();
    const ficha = await db.get(`SELECT * FROM ${clase.tabla} WHERE id = ?`, [id]);
    if (!ficha) throw new Aviso(`Ese ${clase.uno} ya no existe.`, 404);
    const [facturas, cotizaciones] = await Promise.all([
      db.all(
        `SELECT i.id, i.number, i.issue_date, i.due_date, i.currency, i.total, i.status, (${COBRADO} WHERE p.invoice_id = i.id) AS paid, ${SALDO} AS saldo
         FROM acc_invoices i WHERE i.type = ? AND i.third_party_id = ? AND i.status != 'Anulada' ORDER BY i.issue_date DESC, i.id DESC`,
        [clase.factura, id],
      ),
      clase === CLIENTES
        ? db.all(
            "SELECT id, number, issue_date, expiry_date, currency, total, status FROM acc_quotes WHERE client_id = ? AND status != 'Anulada' ORDER BY issue_date DESC, id DESC",
            [id],
          )
        : [],
    ]);
    return {
      ...ficha,
      historia: await historia(db, clase, id),
      facturas: facturas.map((f) => {
        const cerrada = ["Borrador", "Pagada", "Acreditada"].includes(f.status);
        return { ...f, status: estadoFactura(f), balance: cerrada ? 0 : Math.max(0, f.saldo) };
      }),
      cotizaciones: cotizaciones.map((q) => ({ ...q, status: estadoCotizacion(q) })),
    };
  });

/** Todo lo que ha pasado con él, de lo último a lo primero. */
async function historia(db: Awaited<ReturnType<typeof getDB>>, clase: Clase, id: string) {
  const [facturas, pagos, notas, cotizaciones, sueltos] = await Promise.all([
    db.all("SELECT i.id, i.issue_date AS fecha, i.number, i.total, i.currency, i.status FROM acc_invoices i WHERE i.type = ? AND i.third_party_id = ? AND i.status != 'Anulada'", [clase.factura, id]),
    db.all("SELECT p.date AS fecha, p.amount + COALESCE(p.withheld, 0) AS total, i.id, i.number, i.currency FROM acc_payments p JOIN acc_invoices i ON i.id = p.invoice_id WHERE i.type = ? AND i.third_party_id = ?", [clase.factura, id]),
    db.all("SELECT n.fecha, n.numero, n.total, i.id, i.number, i.currency FROM acc_notas n JOIN acc_invoices i ON i.id = n.invoice_id WHERE n.estado = 'Vigente' AND i.type = ? AND i.third_party_id = ?", [clase.factura, id]),
    clase === CLIENTES ? db.all("SELECT id, issue_date AS fecha, number, total, currency, status FROM acc_quotes WHERE client_id = ? AND status != 'Anulada'", [id]) : [],
    db.all("SELECT id, date AS fecha, description, amount AS total, currency FROM acc_transactions WHERE status = 'Completado' AND tercero_ref = ?", [`${clase === CLIENTES ? "c" : "s"}:${id}`]),
  ]);
  const factura = (n: any) => `/admin/accounting/facturacion?factura=${n.id}&tipo=${clase.factura}`;
  return [
    ...cotizaciones.map((q: any) => ({ fecha: q.fecha, que: `Cotización ${q.number}`, nota: q.status, total: q.total, moneda: q.currency, enlace: `/admin/accounting/cotizaciones?cotizacion=${q.id}` })),
    ...facturas.map((f: any) => ({ fecha: f.fecha, que: `Factura ${f.number}`, nota: f.status, total: f.total, moneda: f.currency, enlace: factura(f) })),
    ...notas.map((n: any) => ({ fecha: n.fecha, que: `Nota crédito ${n.numero}`, nota: `Sobre ${n.number}`, total: -n.total, moneda: n.currency, enlace: factura(n) })),
    ...pagos.map((p: any) => ({ fecha: p.fecha, que: clase === CLIENTES ? "Pagó" : "Le pagaste", nota: `Factura ${p.number}`, total: p.total, moneda: p.currency, enlace: factura(p) })),
    ...sueltos.map((m: any) => ({ fecha: m.fecha, que: m.description, nota: "Movimiento", total: m.total, moneda: m.currency, enlace: `/admin/accounting/ingresos-egresos?movimiento=${m.id}` })),
  ]
    .map((h) => ({ ...h, fecha: String(h.fecha).slice(0, 10) }))
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
}

/** Cambia solo lo que llega. */
export const guardar = (clase: Clase) =>
  responder(`No se pudo guardar el ${clase.uno}.`, async (req, { params }: Contexto) => {
    const { id } = await params;
    const d = await cuerpo(req);
    await enTransaccion(async (db) => {
      const actual = await db.get(`SELECT * FROM ${clase.tabla} WHERE id = ?`, [id]);
      if (!actual) throw new Aviso(`Ese ${clase.uno} ya no existe.`, 404);
      const ficha = limpiar(clase, d, actual);
      if (soloDigitos(ficha.document_number) !== soloDigitos(actual.document_number)) await exigirUnico(db, clase, ficha.document_number, id);
      const activo = d.is_active === undefined ? actual.is_active : d.is_active ? 1 : 0;
      await db.run(`UPDATE ${clase.tabla} SET ${clase.campos.map((c) => `${c} = ?`).join(", ")}, is_active = ? WHERE id = ?`, [
        ...clase.campos.map((c) => ficha[c]),
        activo,
        id,
      ]);
    });
  });

/** Se desactiva: sus documentos siguen mostrando su nombre. */
export const desactivar = (clase: Clase) =>
  responder(`No se pudo desactivar el ${clase.uno}.`, async (_req, { params }: Contexto) => {
    const { id } = await params;
    const ficha = await enTransaccion(async (db) => {
      const ficha = await db.get(`SELECT name FROM ${clase.tabla} WHERE id = ?`, [id]);
      if (!ficha) throw new Aviso(`Ese ${clase.uno} ya no existe.`, 404);
      await db.run(`UPDATE ${clase.tabla} SET is_active = 0 WHERE id = ?`, [id]);
      return ficha;
    });
    await anotar(`${clase.uno}_desactivado`, ficha.name);
  });

/* ── Traer una lista de Excel ────────────────────────────────────────── */

/** Cómo suele venir cada columna. El archivo que da «Exportar» sirve tal cual de plantilla. */
const COLUMNAS: [string, RegExp][] = [
  ["document_type", /^tipo/],
  ["document_number", /nit|documento|identificacion|cedula|numero/],
  ["name", /nombre|razon|cliente|proveedor|empresa/],
  ["email", /correo|mail/],
  ["phone", /tel|celular|movil/],
  ["address", /direccion/],
  ["tax_regime", /regimen/],
  ["category", /categoria/],
  ["bank_account", /cuenta|banco/],
  ["notes", /nota|observ/],
];

const sinTildes = (v: unknown) => llano(v).normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Una línea de CSV, con sus comillas. */
function partir(linea: string, separador: string): string[] {
  const celdas = [""];
  let dentro = false;
  for (const c of linea) {
    if (c === '"') dentro = !dentro;
    else if (c === separador && !dentro) celdas.push("");
    else celdas[celdas.length - 1] += c;
  }
  return celdas.map((x) => x.trim());
}

export async function leerFilas(archivo: File): Promise<string[][]> {
  const datos = Buffer.from(await archivo.arrayBuffer());
  if (/\.csv$/i.test(archivo.name)) {
    // Excel en español guarda los CSV con punto y coma y, a veces, sin UTF-8.
    let texto = datos.toString("utf8");
    if (texto.includes("\uFFFD")) texto = datos.toString("latin1");
    const lineas = texto.replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
    const separador = [";", "\t", ","].find((s) => lineas[0]?.includes(s)) ?? ",";
    return lineas.map((l) => partir(l, separador));
  }
  const libro = new ExcelJS.Workbook();
  try {
    await libro.xlsx.load(datos as unknown as ExcelJS.Buffer);
  } catch {
    throw new Aviso("No se pudo abrir ese archivo. Guárdalo como Excel (.xlsx) o CSV e intenta de nuevo.");
  }
  const filas: string[][] = [];
  libro.worksheets[0]?.eachRow((fila) => {
    const celdas: string[] = [];
    fila.eachCell({ includeEmpty: true }, (celda, n) => (celdas[n - 1] = celda.text?.trim() ?? ""));
    filas.push(Array.from(celdas, (c) => c ?? ""));
  });
  return filas;
}

async function importar(clase: Clase, req: Request) {
  const archivo = (await req.formData()).get("file");
  if (!(archivo instanceof File)) throw new Aviso("Elige un archivo de Excel o CSV.");
  const [titulos, ...filas] = await leerFilas(archivo);
  const lugar = new Map<string, number>();
  (titulos ?? []).forEach((t, i) => {
    const campo = COLUMNAS.find(([c, como]) => clase.campos.includes(c) && !lugar.has(c) && como.test(sinTildes(t)))?.[0];
    if (campo) lugar.set(campo, i);
  });
  if (!lugar.has("name")) throw new Aviso("No encontré la columna del nombre. La primera fila tiene que llevar los títulos: Nombre, Documento, Correo, Teléfono…");

  const cuenta = { nuevos: 0, repetidos: 0, incompletos: 0 };
  await enTransaccion(async (db) => {
    const hay = await db.all(`SELECT name, document_number FROM ${clase.tabla}`);
    const documentos = new Set(hay.map((h) => soloDigitos(h.document_number)).filter(Boolean));
    const nombres = new Set(hay.map((h) => llano(h.name)));
    for (const fila of filas) {
      const crudo = Object.fromEntries([...lugar].map(([campo, i]) => [campo, fila[i] ?? ""]));
      let ficha;
      try {
        ficha = limpiar(clase, crudo);
      } catch {
        if (fila.some(Boolean)) cuenta.incompletos++;
        continue;
      }
      const documento = soloDigitos(ficha.document_number);
      if ((documento && documentos.has(documento)) || (!documento && nombres.has(llano(ficha.name)))) {
        cuenta.repetidos++;
        continue;
      }
      if (documento) documentos.add(documento);
      nombres.add(llano(ficha.name));
      await db.run(
        `INSERT INTO ${clase.tabla} (${clase.campos.join(", ")}) VALUES (${clase.campos.map(() => "?").join(", ")})`,
        clase.campos.map((c) => ficha[c]),
      );
      cuenta.nuevos++;
    }
  });
  await anotar(`${clase.uno}s_importados`, `${cuenta.nuevos} de ${archivo.name}`);
  return cuenta;
}
/* eslint-enable @typescript-eslint/no-explicit-any */
