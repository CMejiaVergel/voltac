import { alCuadro, pedirCuadro } from "./cuadro";

export interface Recorrido {
  /** Avance con inercia: 0 cuando la escena toca arriba, 1 cuando se suelta. */
  avance: number;
  /** Avance exacto del scroll, sin inercia. */
  crudo: number;
  /** Pantallas que faltan para verla; 0 si está a la vista, negativo si ya quedó atrás. */
  falta: number;
  /** La escena está a menos de una pantalla de verse. */
  cerca: boolean;
  visible: boolean;
  /** Pantallas que la escena ha subido desde que asomó por abajo. */
  entrada: number;
  /** Cuántas pantallas mide de alto. */
  alto: number;
}

export function hayMovimiento(): boolean {
  return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Sigue el avance de una escena sin leer el diseño en cada cuadro.
 *
 * La posición y el alto se miden solo cuando algo cambia de tamaño; durante el
 * scroll se usa `scrollY`, que el navegador ya tiene listo. Medir en cada
 * cuadro es lo que vuelve pesada una página animada.
 */
export function seguirRecorrido(
  escena: HTMLElement,
  alAvanzar: (r: Recorrido, ahora: number, dt: number) => boolean | void,
  { inercia = 95, fija = true }: { inercia?: number; fija?: boolean } = {},
): () => void {
  let arriba = Infinity;
  let alto = 1;
  let ventana = window.innerHeight;
  let suave = -1;
  let sucio = true;
  const estado: Recorrido = { avance: 0, crudo: 0, falta: Infinity, cerca: false, visible: false, entrada: 0, alto: 0 };

  const medir = () => {
    // Una sección que el navegador todavía se salta (`luego.ts`) no se mide: sería
    // obligarlo a acomodarla ya. Cuando la acomoda cambia de tamaño y se vuelve aquí.
    if (arriba === Infinity && escena.checkVisibility?.({ contentVisibilityAuto: true }) === false) return;
    const r = escena.getBoundingClientRect();
    arriba = r.top + window.scrollY;
    alto = r.height;
    ventana = window.innerHeight;
    sucio = true;
    pedirCuadro();
  };

  const alMover = () => {
    sucio = true;
    pedirCuadro();
  };

  const quitarPaso = alCuadro((ahora, dt) => {
    if (arriba === Infinity) return false;
    const y = window.scrollY;
    const tope = fija ? Math.max(1, alto - ventana) : alto + ventana;
    const inicio = fija ? arriba : arriba - ventana;
    const crudo = Math.min(1, Math.max(0, (y - inicio) / tope));
    estado.crudo = crudo;
    estado.entrada = (y + ventana - arriba) / ventana;
    estado.alto = alto / ventana;
    estado.visible = y + ventana > arriba && y < arriba + alto;
    estado.falta = Math.max(0, arriba - y - ventana) / ventana - Math.max(0, y - arriba - alto) / ventana;
    estado.cerca = Math.abs(estado.falta) < 1;
    if (suave < 0 || !estado.cerca) suave = crudo;
    const falta = crudo - suave;
    suave = Math.abs(falta) < 0.0004 ? crudo : suave + falta * (1 - Math.exp(-dt / inercia));
    estado.avance = suave;
    const moviendo = suave !== crudo;
    if (!sucio && !moviendo && !estado.cerca) return false;
    sucio = false;
    const pideMas = alAvanzar(estado, ahora, dt);
    return moviendo || !!pideMas;
  });

  const observador = new ResizeObserver(medir);
  observador.observe(escena);
  observador.observe(document.body);
  window.addEventListener("scroll", alMover, { passive: true });
  window.addEventListener("resize", medir, { passive: true });
  medir();

  return () => {
    quitarPaso();
    observador.disconnect();
    window.removeEventListener("scroll", alMover);
    window.removeEventListener("resize", medir);
  };
}
