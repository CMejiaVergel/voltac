import { NextResponse } from "next/server";
import { conPermiso } from "@voltac/core/permiso";
import { guardarSubido } from "@/lib/bandeja/enviar";
import { misBuzones } from "@/lib/bandeja/base";
import { FalloZoho } from "@/lib/bandeja/zoho";

/** Un archivo para adjuntar. Queda en el servidor hasta que el correo salga. */
export async function POST(req: Request) {
  const quien = await conPermiso("/admin/bandeja");
  if (!quien || !(await misBuzones(quien)).length) return NextResponse.json({ success: false, error: "No tienes permiso para esto." }, { status: 403 });
  try {
    const archivo = (await req.formData()).get("archivo");
    if (!(archivo instanceof File) || !archivo.size) return NextResponse.json({ success: false, error: "El archivo llegó vacío." }, { status: 400 });
    if (archivo.size > 20 * 1024 * 1024) return NextResponse.json({ success: false, error: `«${archivo.name}» pesa más de 20 MB. Compártelo con un enlace.` }, { status: 413 });
    return NextResponse.json({ success: true, data: await guardarSubido(archivo.name, new Uint8Array(await archivo.arrayBuffer())) });
  } catch (e) {
    console.error("[bandeja] subir", e);
    return NextResponse.json({ success: false, error: e instanceof FalloZoho ? e.message : "No se pudo subir el archivo." }, { status: 500 });
  }
}
