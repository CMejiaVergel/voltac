/**
 * Un solo `requestAnimationFrame` para todo el sitio.
 *
 * Cada escena registra un paso y dice si necesita otro cuadro. Cuando nadie lo
 * pide, el bucle se detiene: una página quieta no debe gastar batería.
 */
export type Paso = (ahora: number, dt: number) => boolean | void;

const pasos = new Set<Paso>();
let primero: Paso | null = null;
let pedido = 0;
let previo = 0;

/** Un cuadro más largo que esto fue una pausa: se retoma desde donde iba, sin saltar. */
const PAUSA_MS = 120;

function vuelta(ahora: number) {
  pedido = 0;
  // Hasta ahí se respeta el reloj: en un equipo lento, las animaciones duran lo mismo.
  const dt = previo ? Math.min(PAUSA_MS, ahora - previo) : 16.7;
  previo = ahora;
  let seguir = primero?.(ahora, dt) === true;
  for (const paso of pasos) if (paso(ahora, dt)) seguir = true;
  if (seguir) pedirCuadro();
  else previo = 0;
}

export function pedirCuadro() {
  if (!pedido) pedido = requestAnimationFrame(vuelta);
}

export function alCuadro(paso: Paso): () => void {
  pasos.add(paso);
  pedirCuadro();
  return () => {
    pasos.delete(paso);
  };
}

/** El que mueve la página va antes que quienes la miran: si no, irían un cuadro atrás. */
export function alPrincipio(paso: Paso): () => void {
  primero = paso;
  pedirCuadro();
  return () => {
    if (primero === paso) primero = null;
  };
}

/** 0 antes de `desde`, 1 después de `hasta`, con entrada y salida suaves. */
export function tramo(valor: number, desde: number, hasta: number): number {
  const t = Math.min(1, Math.max(0, (valor - desde) / (hasta - desde)));
  return t * t * (3 - 2 * t);
}

/** Igual que `tramo`, pero lineal. */
export function parte(valor: number, desde: number, hasta: number): number {
  return Math.min(1, Math.max(0, (valor - desde) / (hasta - desde)));
}

export function mezcla(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Curva de velocidad como las de CSS: `cubic-bezier(x1, y1, x2, y2)`. */
export function curva(x1: number, y1: number, x2: number, y2: number): (t: number) => number {
  const eje = (a: number, b: number, s: number) => ((1 - 3 * b + 3 * a) * s + (3 * b - 6 * a)) * s * s + 3 * a * s;
  return (t) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    let desde = 0;
    let hasta = 1;
    let s = t;
    for (let i = 0; i < 18; i++) {
      const x = eje(x1, x2, s);
      if (Math.abs(x - t) < 0.0004) break;
      if (x < t) desde = s;
      else hasta = s;
      s = (desde + hasta) / 2;
    }
    return eje(y1, y2, s);
  };
}
