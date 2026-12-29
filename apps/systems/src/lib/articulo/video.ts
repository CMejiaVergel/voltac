/** La clave de un video de YouTube, venga como venga el enlace. */
export function claveYoutube(url: string): string | null {
  return /^https?:\/\/(?:www\.|m\.)?(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})(?![\w-])/.exec(url.trim())?.[1] ?? null;
}
