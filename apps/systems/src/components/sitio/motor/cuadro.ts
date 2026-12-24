/**
 * Un solo `requestAnimationFrame` para todo el sitio.
 *
 * Cada escena registra un paso y dice si necesita otro cuadro. Cuando nadie lo
 * pide, el bucle se detiene: una página quieta no debe gastar batería.
 */
export type Paso = (ahora: number, dt: number) => boolean | void;

const pasos = new Set<Paso>();
let pedido = 0;
let previo = 0;

function vuelta(ahora: number) {
  pedido = 0;
  const dt = previo ? Math.min(50, ahora - previo) : 16.7;
  previo = ahora;
  let seguir = false;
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
