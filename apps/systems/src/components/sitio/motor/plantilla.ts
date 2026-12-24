/**
 * Plantilla de un letrero para pintar sobre una foto: rojo = letra nítida,
 * verde = halo del aerosol. Se dibuja dentro del taller, con la misma letra del
 * sitio, para que cambiar el texto no exija preparar otra imagen.
 */
export interface Letrero {
  texto: string;
  /** Ancho sobre alto. */
  proporcion: number;
  /** Letras por renglón, como máximo. */
  columnas: number;
  familia: string;
  /** Archivo de la letra. Sin él se usa la del sistema. */
  archivo?: string;
}

/** Parte la frase en renglones parejos sin pasar de cierto número de letras. */
export function renglones(texto: string, columnas: number): string[] {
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

/** Busca en las hojas de estilo el archivo latino de una letra. Se llama desde la página. */
export function archivoDeLetra(familia: string): string | undefined {
  const nombre = familia.replace(/["']/g, "");
  for (const hoja of document.styleSheets) {
    try {
      for (const regla of hoja.cssRules) {
        if (!(regla instanceof CSSFontFaceRule)) continue;
        const e = regla.style;
        if (e.getPropertyValue("font-family").replace(/["']/g, "") !== nombre) continue;
        if (!/U\+0+-/i.test(e.getPropertyValue("unicode-range"))) continue;
        const ruta = e.getPropertyValue("src").match(/url\(["']?([^"')]+)/)?.[1];
        if (ruta) return new URL(ruta, hoja.href ?? window.location.href).href;
      }
    } catch {
      // Hoja de otro sitio: no se puede leer y no hace falta.
    }
  }
}

export async function dibujarPlantilla({ texto, proporcion, columnas, familia, archivo }: Letrero): Promise<ImageBitmap> {
  if (archivo) {
    const letra = new FontFace("Letrero", `url(${archivo})`, { weight: "100 900", stretch: "62% 125%" });
    (self as unknown as { fonts: FontFaceSet }).fonts.add(await letra.load());
  }
  const alto = proporcion > 1 ? 720 : 1400;
  const ancho = Math.round(alto * proporcion);
  const lineas = renglones(texto, columnas);
  const paso = alto / altoEnRenglones(texto, columnas);
  const fuente = (px: number) => `720 ${px}px ${archivo ? "Letrero" : familia}, sans-serif`;
  // Se dibuja con el procesador: la tarjeta queda libre para lo que está en pantalla.
  const nueva = () => new OffscreenCanvas(ancho, alto).getContext("2d", { willReadFrequently: true })!;
  const letra = nueva();
  let px = paso * 1.04;
  letra.font = fuente(px);
  const mayor = Math.max(...lineas.map((l) => letra.measureText(l).width));
  px = Math.min(px, (px * (ancho - 40)) / mayor);
  letra.font = fuente(px);
  letra.textBaseline = "alphabetic";
  letra.fillStyle = "#f00";
  lineas.forEach((l, i) => letra.fillText(l, 12, paso * i + paso / 2 + px * 0.34));
  const halo = nueva();
  halo.filter = `blur(${Math.round(paso * 0.09)}px)`;
  halo.drawImage(letra.canvas, 0, 0);
  halo.filter = "none";
  halo.globalCompositeOperation = "source-in";
  halo.fillStyle = "#0f0";
  halo.fillRect(0, 0, ancho, alto);
  const junta = nueva();
  junta.fillStyle = "#000";
  junta.fillRect(0, 0, ancho, alto);
  junta.globalCompositeOperation = "lighter";
  junta.drawImage(letra.canvas, 0, 0);
  junta.drawImage(halo.canvas, 0, 0);
  return createImageBitmap(junta.canvas);
}
