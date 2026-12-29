/**
 * Cuándo el inicio se recorre por paradas.
 *
 * Sin JavaScript, con menos movimiento pedido o en una pantalla muy baja o muy
 * angosta (un celular acostado, una página muy ampliada) los textos no cabrían en
 * una sola pantalla: ahí la misma página se lee de corrido.
 *
 * Lo usa también el guion que corre antes de pintar (`app/(sitio)/layout.tsx`).
 */
const QUIETUD = "(prefers-reduced-motion: no-preference)";

export const GUIADA = `${QUIETUD} and (min-width: 340px) and (min-height: 540px), ${QUIETUD} and (min-width: 340px) and (min-height: 500px) and (max-aspect-ratio: 11/10)`;

/** Una sola columna. Es la misma condición de las hojas de estilo del inicio. */
export const ANGOSTA = "(max-width: 900px), (max-aspect-ratio: 11/10)";

/** Letra del navegador agrandada por la persona: respetarla vale más que el recorrido. */
export const LETRA_MAXIMA = 19;

export function hayMovimiento(): boolean {
  return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function cabeGuiada(): boolean {
  return window.matchMedia(GUIADA).matches && parseFloat(getComputedStyle(document.documentElement).fontSize) <= LETRA_MAXIMA;
}
