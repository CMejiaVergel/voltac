import { getDB } from "../../../db";
import { extractTextFromPdf } from "../../invoice-parser/extractors/pdf-extractor";
import { leerRut } from "../../rut";
import { Aviso, responder } from "../../servidor";
import { sinDv } from "../../terceros";

/** Lee un RUT y dice si ese NIT ya está. No guarda nada ni se queda con el archivo. */
export const POST = responder("No se pudo leer el RUT.", async (req) => {
  const archivo = (await req.formData()).get("file");
  if (!(archivo instanceof File) || !(archivo.type === "application/pdf" || /\.pdf$/i.test(archivo.name))) throw new Aviso("Elige el RUT en PDF.");
  if (archivo.size > 10 * 1024 * 1024) throw new Aviso("Ese archivo pesa demasiado para ser un RUT.");
  const { text } = await extractTextFromPdf(Buffer.from(await archivo.arrayBuffer()));
  if (text.replace(/\s/g, "").length < 200) throw new Aviso("Ese PDF es una foto o un escaneo y no se puede leer. Pide el RUT descargado de la página de la DIAN.", 422);
  const rut = leerRut(text);
  if (!rut) throw new Aviso("Ese PDF no parece un RUT de la DIAN.", 422);
  const db = await getDB();
  const buscar = async (tabla: string) => (await db.all(`SELECT id, name, document_number FROM ${tabla} WHERE document_number != ''`)).find((t) => sinDv(t.document_number) === rut.document_number);
  const [cliente, proveedor] = await Promise.all([buscar("acc_clients"), buscar("acc_suppliers")]);
  return { ...rut, cliente: cliente ?? null, proveedor: proveedor ?? null };
});
