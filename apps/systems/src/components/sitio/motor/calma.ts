/**
 * Hace lo pesado en los ratos en que nadie está bajando la página: de a una
 * cosa por vez y solo cuando ya terminó de cargar.
 */
type Tarea = () => Promise<void> | void;

const PAUSA = 320;
const cola = new Set<Tarea>();
let ultimo = 0;
let reloj = 0;
let ocupado = false;
let atento = false;

function mover() {
  ultimo = performance.now();
}

function revisar() {
  reloj = 0;
  if (!cola.size || ocupado) return;
  const falta = PAUSA - (performance.now() - ultimo);
  if (document.readyState !== "complete" || falta > 0) return pedir(Math.max(100, falta));
  const [tarea] = cola;
  cola.delete(tarea);
  ocupado = true;
  void Promise.resolve(tarea()).finally(() => {
    ocupado = false;
    // La siguiente también espera su propia pausa.
    if (cola.size) pedir(PAUSA);
  });
}

function pedir(ms: number) {
  if (!reloj) reloj = window.setTimeout(revisar, ms);
}

/** Pone la tarea en la fila. Pedirla dos veces no la repite. */
export function enCalma(tarea: Tarea): () => void {
  if (!atento) {
    atento = true;
    for (const e of ["scroll", "wheel", "touchmove", "keydown"]) window.addEventListener(e, mover, { passive: true });
  }
  cola.add(tarea);
  pedir(PAUSA);
  return () => {
    cola.delete(tarea);
  };
}
