/** La clave de un video de YouTube, venga como venga el enlace. */
export function claveYoutube(url: string): string | null {
  return /^https?:\/\/(?:www\.|m\.)?(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})(?![\w-])/.exec(url.trim())?.[1] ?? null;
}

/** Un video propio: vive en los archivos del sitio, no en YouTube. */
export const videoPropio = (url: string): string | null => (/^\/api\/uploads\/news\/[\w-]+\.mp4$/.test(url.trim()) ? url.trim() : null);

/** «1:07» en el formato que piden los buscadores: PT1M7S. */
export function duracionIso(dura: string): string | undefined {
  const m = /^(\d{1,2}):([0-5]\d)$/.exec(dura.trim());
  return m ? `PT${Number(m[1])}M${Number(m[2])}S` : undefined;
}
