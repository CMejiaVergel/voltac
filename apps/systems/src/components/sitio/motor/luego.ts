import { reposo } from "./calma";

/**
 * Acomoda, de a una, las secciones que quedan debajo de la primera pantalla.
 *
 * Llegan marcadas con `data-luego` y el navegador se las salta (`sitio.css`):
 * acomodar la página entera de una vez le tomaba dos y tres segundos a un
 * celular lento, y mientras tanto no se veía nada. Aquí se hace en los ratos
 * libres, para que cuando la persona empiece a bajar ya estén listas.
 */
const PAUSA = 150;
const PENDIENTE = '[data-luego=""]';

/** Todas ya. Hace falta cuando se va a saltar a un punto: sin las alturas de verdad se llega a otro. */
export function acomodarTodo() {
  document.querySelectorAll<HTMLElement>(PENDIENTE).forEach((e) => (e.dataset.luego = "listo"));
}

export function acomodarDeAUna(): () => void {
  // Sin esta función el navegador las acomoda igual, a medida que se acercan.
  if (!("requestIdleCallback" in window)) return () => {};
  let vivo = true;
  let turno = 0;
  let reloj = 0;

  const seguir = () => {
    if (vivo && document.querySelector(PENDIENTE)) turno = requestIdleCallback(una);
  };
  const una = () => {
    if (reposo() < PAUSA) {
      reloj = window.setTimeout(seguir, PAUSA);
      return;
    }
    const seccion = document.querySelector<HTMLElement>(PENDIENTE);
    if (seccion) seccion.dataset.luego = "listo";
    seguir();
  };
  const alTocar = (e: MouseEvent) => {
    if (e.target instanceof Element && e.target.closest('a[href*="#"]')) acomodarTodo();
  };

  document.addEventListener("click", alTocar, { capture: true });
  // Antes de la letra definitiva no vale la pena: habría que acomodar dos veces.
  const cargada = document.readyState === "complete" ? Promise.resolve() : new Promise((bien) => window.addEventListener("load", bien, { once: true }));
  void cargada.then(() => document.fonts.ready).then(seguir);

  return () => {
    vivo = false;
    cancelIdleCallback(turno);
    window.clearTimeout(reloj);
    document.removeEventListener("click", alTocar, { capture: true });
  };
}
