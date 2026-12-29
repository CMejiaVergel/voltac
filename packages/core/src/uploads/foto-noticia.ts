import { NextResponse } from "next/server";
import { SIN_PERMISO, conPermiso } from "../permiso";
import { guardarFoto } from "./guardar";

/** Las fotos de una noticia: las del texto y, más grande, la de la portada. */
export async function POST(req: Request) {
  if (!(await conPermiso("/api/upload-news-image"))) return NextResponse.json({ error: SIN_PERMISO }, { status: 403 });
  try {
    const datos = await req.formData();
    const archivo = datos.get("file");
    if (!(archivo instanceof File) || !archivo.size) return NextResponse.json({ error: "No llegó ninguna foto." }, { status: 400 });
    return NextResponse.json({ url: await guardarFoto(archivo, "news", datos.get("para") === "portada" ? 1920 : 1400) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "No se pudo subir la foto." }, { status: 400 });
  }
}
