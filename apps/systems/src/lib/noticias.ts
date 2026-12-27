/** Publicada y con su fecha ya cumplida: una programada no se ve hasta que llega su hora. */
export const VISIBLE = "estado = 1 AND datetime(fecha_publicacion) <= datetime('now')";

/** La dirección donde el panel muestra lo que se está escribiendo. Ninguna noticia puede usarla. */
export const VISTA_PREVIA = "vista-previa";

export function etiquetasDe(texto: string | null): string[] {
  try {
    const v = JSON.parse(texto || "[]");
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
}
