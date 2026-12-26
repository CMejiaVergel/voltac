import { mkdir, writeFile } from "fs/promises";
import { join } from "path";
import sharp from "sharp";
import { uploadsDir, uploadsUrl } from "../paths";
import { currentVertical } from "../vertical";

/** Guarda una foto subida desde el panel, lista para la página, y devuelve su dirección. */
export async function guardarFoto(archivo: File, carpeta: "news" | "projects", ancho = 1920): Promise<string> {
  const original = Buffer.from(await archivo.arrayBuffer());
  const lista = await sharp(original)
    .rotate() // el celular guarda la foto acostada y anota aparte cómo se giró
    .flatten({ background: "#fff" })
    .resize({ width: ancho, withoutEnlargement: true })
    .jpeg({ quality: 82, progressive: true })
    .toBuffer()
    .catch(() => {
      throw new Error("Ese archivo no se pudo abrir como foto. Prueba con un JPG o un PNG.");
    });

  const destino = uploadsDir(currentVertical(), carpeta);
  await mkdir(destino, { recursive: true });
  const nombre = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  await writeFile(join(destino, nombre), lista);
  return uploadsUrl(carpeta, nombre);
}
