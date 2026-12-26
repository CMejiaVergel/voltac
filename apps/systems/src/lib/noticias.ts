/** Publicada y con su fecha ya cumplida: una programada no se ve hasta que llega su hora. */
export const VISIBLE = "estado = 1 AND datetime(fecha_publicacion) <= datetime('now')";

export function etiquetasDe(texto: string | null): string[] {
  try {
    const v = JSON.parse(texto || "[]");
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
}
