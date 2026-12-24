/**
 * Plantilla de un letrero para pintar sobre una foto. Se dibuja con la misma
 * letra del sitio, así que cambiar el texto no exige preparar otra imagen.
 */
export interface Letrero {
  texto: string;
  /** Ancho sobre alto. */
  proporcion: number;
  /** Letras por renglón, como máximo. */
  columnas: number;
  familia: string;
}

/** Parte la frase en renglones parejos sin pasar de cierto número de letras. */
function renglones(texto: string, columnas: number): string[] {
  const salida: string[] = [];
  let linea = "";
  for (const palabra of texto.split(" ")) {
    if (linea && (linea + " " + palabra).length > columnas) {
      salida.push(linea);
      linea = palabra;
    } else linea = linea ? `${linea} ${palabra}` : palabra;
  }
  if (linea) salida.push(linea);
  return salida;
}

/** Renglones que ocupa la plantilla. Queda aire abajo para las letras que bajan. */
export function altoEnRenglones(texto: string, columnas: number): number {
  return renglones(texto, columnas).length + 0.32;
}

export function dibujarPlantilla({ texto, proporcion, columnas, familia }: Letrero): ImageBitmap {
  const alto = proporcion > 1 ? 640 : 1240;
  const ancho = Math.round(alto * proporcion);
  const lineas = renglones(texto, columnas);
  const paso = alto / altoEnRenglones(texto, columnas);
  const fuente = (px: number) => `720 ${px}px ${familia}, sans-serif`;
  const lienzo = new OffscreenCanvas(ancho, alto);
  // Con el procesador: la gráfica queda libre para lo que está en pantalla.
  const c = lienzo.getContext("2d", { willReadFrequently: true, alpha: false }) as OffscreenCanvasRenderingContext2D;
  c.fillStyle = "#000";
  c.fillRect(0, 0, ancho, alto);
  c.fillStyle = "#fff";
  let px = paso * 1.04;
  c.font = fuente(px);
  const mayor = Math.max(...lineas.map((l) => c.measureText(l).width));
  px = Math.min(px, (px * (ancho - 40)) / mayor);
  c.font = fuente(px);
  lineas.forEach((l, i) => c.fillText(l, 12, paso * i + paso / 2 + px * 0.34));
  return lienzo.transferToImageBitmap();
}
