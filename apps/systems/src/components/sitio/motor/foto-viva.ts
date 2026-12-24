import { abrirLienzo, archivoDe, direccion, escalaLienzo, puedeDibujar, type Lienzo } from "./lienzo";
import type { Textura, Valor } from "./pieza-foto";
import { hayMovimiento, seguirRecorrido, type Recorrido } from "./recorrido";

/**
 * Una foto de la página dibujada con un sombreador propio.
 *
 * La `<img>` sigue en su sitio y siempre se ve: el lienzo solo dibuja encima lo
 * que se mueve (pintura, flujo), casi todo transparente. Así la foto conserva su
 * nitidez y quien no tiene gráfica, o pidió menos movimiento, no pierde nada.
 * El lienzo se crea cuando la escena está por llegar y se libera al alejarse.
 *
 * El color que devuelve `pintar` va premultiplicado: con alfa 0 suma luz, con
 * color 0 oscurece.
 */
export interface OpcionesFotoViva {
  escena: HTMLElement;
  /** Caja que cubre el lienzo. Puede ser solo la parte de la foto que cambia. */
  caja: HTMLElement;
  img: HTMLImageElement;
  /** Cuerpo del sombreador: debe definir `vec4 pintar(vec2 uv, vec2 px)`. */
  dibujo: string;
  uniformes: string[];
  texturas?: () => Record<string, Textura>;
  /** Valores de cada cuadro. Devolver `seguir` pide el siguiente. */
  paso: (r: Recorrido, ahora: number, dt: number) => { valores: Record<string, Valor>; seguir?: boolean };
  fija?: boolean;
  /** Ancho con que se sube la foto a la gráfica: solo se usa para dar luz. */
  anchoFoto?: number;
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
  let abriendo = false;
  let fallo = false;
  let terminado = false;
  let cerca = false;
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

  const soltar = () => {
    if (!lienzo) return;
    lienzo.cerrar();
    lienzo = null;
    op.alCambiar?.(false);
  };

  const abrir = async () => {
    abriendo = true;
    try {
      const foto = await archivoDe(op.img);
      if (terminado || !cerca) return;
      const texturas = op.texturas?.() ?? {};
      for (const t of Object.values(texturas)) if (typeof t.fuente === "string") t.fuente = direccion(t.fuente);
      const nuevo = abrirLienzo(
        "foto",
        { dibujo: op.dibujo, uniformes: op.uniformes, foto, anchoFoto: op.anchoFoto ?? 1000, texturas },
        { ...medidas(), valores },
      );
      lienzo = nuevo;
      op.caja.append(nuevo.elemento);
      await nuevo.listo;
      if (lienzo === nuevo) op.alCambiar?.(true);
    } catch (e) {
      // Se queda la foto normal. En desarrollo conviene saber por qué.
      fallo = true;
      soltar();
      if (process.env.NODE_ENV !== "production") console.warn("Foto sin animar:", e);
    } finally {
      abriendo = false;
    }
  };

  const quitar = seguirRecorrido(
    op.escena,
    (r, ahora, dt) => {
      cerca = r.cerca;
      if (cerca && !lienzo && !abriendo && !fallo) void abrir();
      else if (!cerca && lienzo) soltar();
      const paso = op.paso(r, ahora, dt);
      const cambio = !iguales(paso.valores, valores);
      valores = paso.valores;
      if (!r.visible) return false;
      if (cambio) lienzo?.mandar({ valores });
      return !!lienzo && !!paso.seguir;
    },
    { fija: op.fija ?? false },
  );

  const observador = new ResizeObserver(() => lienzo?.mandar(medidas()));
  observador.observe(op.caja);
  observador.observe(op.img);

  return () => {
    terminado = true;
    quitar();
    observador.disconnect();
    soltar();
  };
}
