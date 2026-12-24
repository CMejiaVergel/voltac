/**
 * Plantilla de un letrero para pintar sobre una foto. Se dibuja con la misma
 * letra del sitio, así que cambiar el texto no exige preparar otra imagen.
 */
export interface Letrero {
  renglones: string[];
  /** Ancho sobre alto del lugar donde se pinta. */
  proporcion: number;
  /** Alto de la plantilla, en píxeles. */
  alto: number;
  /** Letra más ancha, como la de los titulares. */
  ancha?: boolean;
  familia: string;
}

/** Renglones que ocupa la plantilla. Queda aire abajo para las letras que bajan. */
export function altoEnRenglones(renglones: string[]): number {
  return renglones.length + 0.32;
}

export function dibujarPlantilla({ renglones, proporcion, alto, ancha, familia }: Letrero): ImageBitmap {
  const ancho = Math.round(alto * proporcion);
  const paso = alto / altoEnRenglones(renglones);
  const fuente = (px: number) => `720 ${px}px ${familia}, sans-serif`;
  const lienzo = new OffscreenCanvas(ancho, alto);
  // Con el procesador: la gráfica queda libre para lo que está en pantalla.
  const c = lienzo.getContext("2d", { willReadFrequently: true, alpha: false }) as OffscreenCanvasRenderingContext2D;
  c.fillStyle = "#000";
  c.fillRect(0, 0, ancho, alto);
  c.fillStyle = "#fff";
  if (ancha && "fontStretch" in c) c.fontStretch = "semi-expanded";
  let px = paso * 1.04;
  c.font = fuente(px);
  const mayor = Math.max(...renglones.map((l) => c.measureText(l).width));
  px = Math.min(px, (px * (ancho - 24)) / mayor);
  c.font = fuente(px);
  renglones.forEach((l, i) => c.fillText(l, 12, paso * i + paso / 2 + px * 0.34));
  return lienzo.transferToImageBitmap();
}
