import { getDB } from "../../../../db";
import { parseInvoice } from "../../../../accounting/invoice-parser/invoice-parser.service";
import { Aviso, responder } from "../../../servidor";

const soloNumero = (nit: unknown) => String(nit ?? "").replace(/[.\s-]/g, "").toLowerCase();
const llano = (nombre: unknown) => String(nombre ?? "").trim().toLowerCase();

/** Quién es el tercero de la factura, por NIT y si no por nombre. `null` si no está en la lista. */
async function buscarTercero(tabla: "acc_clients" | "acc_suppliers", nombre: string, nit: string) {
  const db = await getDB();
  const activos = await db.all<{ id: number; name: string; document_number: string | null }[]>(
    `SELECT id, name, document_number FROM ${tabla} WHERE is_active = 1`,
  );
  return (
    (soloNumero(nit) && activos.find((t) => soloNumero(t.document_number) === soloNumero(nit))) ||
    (llano(nombre).length > 3 && activos.find((t) => llano(t.name) === llano(nombre))) ||
    null
  );
}

/**
 * Lee una factura en PDF y devuelve lo que encontró. No guarda nada: ni la factura ni el
 * tercero, que antes se creaba con solo mirar el archivo aunque después se descartara.
 */
export const POST = responder("No se pudo leer el PDF.", async (req) => {
  const formulario = await req.formData();
  const archivo = formulario.get("file");
  const emitida = formulario.get("type") !== "received";
  // Algunos celulares mandan el archivo sin decir de qué tipo es.
  if (!(archivo instanceof File) || !(archivo.type === "application/pdf" || /\.pdf$/i.test(archivo.name))) {
    throw new Aviso("Elige un archivo PDF.");
  }

  const leido = await parseInvoice(Buffer.from(await archivo.arrayBuffer()), {
    type: emitida ? "emitted" : "received",
    forceOCR: formulario.get("forceOCR") === "true",
    skipAI: formulario.get("skipAI") === "true",
  });
  if (!leido.success) throw new Aviso(leido.error || "No se pudo sacar información de este PDF.", 422);

  const d = leido.data ?? {};
  const nombre = (emitida ? d.client_name : d.issuer_name) || d.supplier_name || "";
  const nit = (emitida ? d.client_nit : d.issuer_nit) || "";
  const tercero = await buscarTercero(emitida ? "acc_clients" : "acc_suppliers", nombre, nit);

  return {
    ...d,
    third_party_id: tercero ? String(tercero.id) : "",
    third_party_name: tercero?.name ?? nombre,
    third_party_nit: nit,
    validation: leido.validation,
    metadata: leido.metadata,
  };
});
