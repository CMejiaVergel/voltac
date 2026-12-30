import { extractTextFromPdf } from "@voltac/core/accounting/invoice-parser/extractors/pdf-extractor";
import { leerRut } from "@voltac/core/accounting/rut";
import { Aviso, responder } from "@voltac/core/accounting/servidor";
import { conPermiso } from "@voltac/core/permiso";
import { guardarAdjunto } from "@/lib/asistente/base";

export const dynamic = "force-dynamic";

/** Un archivo para el asistente. Se guarda lo que dice, no el archivo. */
export const POST = responder("No se pudo leer el archivo.", async (req) => {
  if (!(await conPermiso("/admin/asistente"))) throw new Aviso("No tienes permiso para esto.", 403);
  const f = (await req.formData()).get("file");
  if (!(f instanceof File) || !/\.(pdf|xml|csv|txt)$/i.test(f.name)) throw new Aviso("Adjunta un PDF, un XML, un CSV o un texto.");
  if (f.size > 10 * 1024 * 1024) throw new Aviso("El archivo pesa más de 10 MB.");
  const datos = Buffer.from(await f.arrayBuffer());
  const pdf = /\.pdf$/i.test(f.name);
  const texto = pdf ? (await extractTextFromPdf(datos)).text : datos.toString("utf8");
  if (texto.replace(/\s/g, "").length < 20) throw new Aviso("Ese archivo es una foto o un escaneo y no se puede leer.", 422);
  const rut = pdf ? leerRut(texto) : null;
  const nombre = f.name.replace(/[\r\n]/g, " ").slice(0, 120);
  return { id: await guardarAdjunto(nombre, rut ? "rut" : "texto", rut ? JSON.stringify(rut) : texto.slice(0, 200_000)), nombre, rut: !!rut };
});
