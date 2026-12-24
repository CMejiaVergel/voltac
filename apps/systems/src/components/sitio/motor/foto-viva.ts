import { abrirLienzo, archivoDe, direccion, escalaLienzo, puedeDibujar, type Lienzo } from "./lienzo";
import type { Textura, Valor } from "./pieza-foto";
import { hayMovimiento, seguirRecorrido, type Recorrido } from "./recorrido";
import { vidaDeLienzo } from "./vida";

/**
 * Una foto de la página dibujada con un sombreador propio.
 *
 * La `<img>` sigue en su sitio y siempre se ve: el lienzo solo dibuja encima lo
 * que se mueve (pintura, flujo), casi todo transparente. Así la foto conserva su
 * nitidez y quien no tiene gráfica, o pidió menos movimiento, no pierde nada.
 *
 * El color que devuelve `pintar` va premultiplicado: con alfa 0 suma luz, con
 * color 0 oscurece.
 */
export interface OpcionesFotoViva {
  escena: HTMLElement;
  /** Caja que cubre el lienzo. Puede ser solo la parte de la foto que cambia. */
  caja: HTMLElement;
  img: HTMLImageElement;
  /**
   * Versión chica de la foto, si el sombreador solo la usa para saber cómo cae
   * la luz. Sin ella se usa la misma que está en pantalla, a `anchoFoto`.
   */
  luz?: string;
  anchoFoto?: number;
  /** Cuerpo del sombreador: debe definir `vec4 pintar(vec2 uv, vec2 px)`. */
  dibujo: string;
  uniformes: string[];
  texturas?: () => Record<string, Textura>;
  /** Valores de cada cuadro. Devolver `seguir` pide el siguiente. */
  paso: (r: Recorrido, ahora: number, dt: number) => { valores: Record<string, Valor>; seguir?: boolean };
  fija?: boolean;
  alCambiar?: (viva: boolean) => void;
}

function iguales(a: Record<string, Valor>, b: Record<string, Valor>): boolean {
  for (const k in a) {
    const x = a[k];
    const y = b[k];
    if (x === y) continue;
    if (typeof x === "number" || typeof y === "number" || !y || x.some((n, i) => n !== y[i])) return false;
  }
  return true;
}

export function fotoViva(op: OpcionesFotoViva): () => void {
  if (!hayMovimiento() || !puedeDibujar()) return () => {};
  let lienzo: Lienzo<"foto"> | null = null;
  let valores: Record<string, Valor> = {};

  const medidas = () => {
    const c = op.caja.getBoundingClientRect();
    const i = op.img.getBoundingClientRect();
    const ancho = op.caja.clientWidth;
    const alto = op.caja.clientHeight;
    const s = escalaLienzo(ancho, alto);
    return {
      ancho: Math.max(1, Math.round(ancho * s)),
      alto: Math.max(1, Math.round(alto * s)),
      marco: [(i.left - c.left) * s, (i.top - c.top) * s, i.width * s, i.height * s] as const,
    };
  };

  const vida = vidaDeLienzo(async (sirve) => {
    // El lienzo va encima de la foto: hasta que ella no llegue, no hay nada que animar.
    const enPantalla = await archivoDe(op.img);
    if (!sirve()) return;
    const texturas = op.texturas?.() ?? {};
    for (const t of Object.values(texturas)) if (typeof t.fuente === "string") t.fuente = direccion(t.fuente);
    const nuevo = abrirLienzo(
      "foto",
      {
        dibujo: op.dibujo,
        uniformes: op.uniformes,
        foto: op.luz ? direccion(op.luz) : enPantalla,
        anchoFoto: op.luz ? undefined : op.anchoFoto,
        texturas,
      },
      { ...medidas(), valores },
      Object.values(texturas).flatMap((t) => (typeof t.fuente === "string" ? [] : [t.fuente])),
    );
    lienzo = nuevo;
    op.caja.append(nuevo.elemento);
    const cerrar = () => {
      nuevo.cerrar();
      if (lienzo === nuevo) lienzo = null;
      op.alCambiar?.(false);
    };
    try {
      await nuevo.listo;
    } catch (e) {
      cerrar();
      throw e;
    }
    op.alCambiar?.(true);
    return cerrar;
  });

  const quitar = seguirRecorrido(
    op.escena,
    (r, ahora, dt) => {
      vida.seguir(r.falta);
      const paso = op.paso(r, ahora, dt);
      const cambio = !iguales(paso.valores, valores);
      valores = paso.valores;
      if (cambio) lienzo?.mandar({ valores });
      return r.visible && !!lienzo && !!paso.seguir;
    },
    { fija: op.fija ?? false },
  );

  const observador = new ResizeObserver(() => lienzo?.mandar(medidas()));
  observador.observe(op.caja);
  observador.observe(op.img);

  return () => {
    quitar();
    observador.disconnect();
    vida.terminar();
  };
}
