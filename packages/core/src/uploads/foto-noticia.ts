import { NextResponse } from "next/server";
import { SIN_PERMISO, conPermiso } from "../permiso";
import { guardarFoto } from "./guardar";

/** Las fotos que van dentro del texto de una noticia. */
export async function POST(req: Request) {
  if (!(await conPermiso("/api/upload-news-image"))) return NextResponse.json({ error: SIN_PERMISO }, { status: 403 });
  try {
    const archivo = (await req.formData()).get("file");
    if (!(archivo instanceof File) || !archivo.size) return NextResponse.json({ error: "No llegó ninguna foto." }, { status: 400 });
    return NextResponse.json({ url: await guardarFoto(archivo, "news", 1400) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "No se pudo subir la foto." }, { status: 400 });
  }
}
