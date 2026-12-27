import { alCuadro, pedirCuadro } from "./cuadro";

export interface Cercania {
  visible: boolean;
  /** Pantallas que faltan para verlo; negativo si ya quedó atrás. */
  falta: number;
}

/**
 * Lo mismo que `seguirEscena`, para las páginas que se leen de corrido.
 *
 * Avisa cuando el elemento entra, sale o se acerca. Si lo que se le pasa devuelve `true`, lo
 * vuelve a llamar en cada cuadro, pero solo mientras se esté viendo.
 */
export function seguirVista(el: HTMLElement, alAvanzar: (a: Cercania, ahora: number, dt: number) => boolean | void): () => void {
  const donde = (): Cercania => {
    const r = el.getBoundingClientRect();
    const alto = window.innerHeight || 1;
    return { visible: r.top < alto && r.bottom > 0, falta: r.top > alto ? (r.top - alto) / alto : r.bottom < 0 ? r.bottom / alto : 0 };
  };
  const quitar = alCuadro((ahora, dt) => {
    const a = donde();
    return alAvanzar(a, ahora, dt) === true && a.visible;
  });
  const avisos = ["0px", "100% 0px", "300% 0px"].map((rootMargin) => {
    const o = new IntersectionObserver(() => pedirCuadro(), { rootMargin });
    o.observe(el);
    return o;
  });
  return () => {
    quitar();
    avisos.forEach((o) => o.disconnect());
  };
}
