/**
 * Achica una foto en el navegador antes de enviarla.
 *
 * Las del celular pesan más de lo que recibe el servidor, y el formulario fallaba sin decir por
 * qué. Si el navegador no sabe abrir el archivo se envía tal cual, y decide el servidor.
 */
export async function aligerar(archivo: File, ancho = 1920): Promise<File> {
  try {
    const foto = await createImageBitmap(archivo);
    const escala = Math.min(1, ancho / foto.width);
    if (escala === 1 && archivo.size < 1_500_000) return archivo;

    const lienzo = document.createElement("canvas");
    lienzo.width = Math.round(foto.width * escala);
    lienzo.height = Math.round(foto.height * escala);
    const pincel = lienzo.getContext("2d")!;
    // El JPEG no tiene transparencia: sin fondo, un logo en PNG quedaba sobre negro.
    pincel.fillStyle = "#fff";
    pincel.fillRect(0, 0, lienzo.width, lienzo.height);
    pincel.drawImage(foto, 0, 0, lienzo.width, lienzo.height);
    const jpg = await new Promise<Blob | null>((listo) => lienzo.toBlob(listo, "image/jpeg", 0.88));
    return jpg ? new File([jpg], `${archivo.name.replace(/\.[^.]+$/, "")}.jpg`, { type: "image/jpeg" }) : archivo;
  } catch {
    return archivo;
  }
}
