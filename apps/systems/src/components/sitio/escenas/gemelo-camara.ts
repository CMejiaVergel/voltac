/** Cuentas de la cámara del gemelo. Las usan el dibujo y los letreros que lo acompañan. */

export interface Marco {
  x: number;
  y: number;
  ancho: number;
  alto: number;
}

export interface Camara {
  m: number[];
  mueve: [number, number, number];
}

export const LEJOS = 7;
/** Punto alrededor del que gira la cámara, en coordenadas de la foto. */
const PIVOTE: [number, number, number] = [0.54, 0.6, 2.05];

function giro(guinada: number, cabeceo: number): number[] {
  const cy = Math.cos(guinada);
  const sy = Math.sin(guinada);
  const cx = Math.cos(cabeceo);
  const sx = Math.sin(cabeceo);
  // Por columnas, como lo pide WebGL.
  return [cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy];
}

export function camara(vuelo: number, puntero: readonly [number, number]): Camara {
  return {
    m: giro(-0.44 * vuelo + puntero[0] * 0.03 * vuelo, 0.32 * vuelo + puntero[1] * 0.02 * vuelo),
    mueve: [0.05 * vuelo, 0.06 * vuelo, 0.6 * vuelo],
  };
}

export function pivote(prop: number): [number, number, number] {
  return [(PIVOTE[0] - 0.5) * PIVOTE[2], (PIVOTE[1] - 0.5) * prop * PIVOTE[2], PIVOTE[2]];
}

/** Dónde cae en pantalla un punto de la foto a cierta profundidad. */
export function proyectar(u: number, v: number, d: number, marco: Marco, prop: number, { m, mueve }: Camara) {
  const z = 1 / (d * (1 - 1 / LEJOS) + 1 / LEJOS);
  const piv = pivote(prop);
  const r = [(u - 0.5) * z - piv[0], (v - 0.5) * prop * z - piv[1], z - piv[2]];
  const eje = (i: number) => m[i] * r[0] + m[i + 3] * r[1] + m[i + 6] * r[2] + piv[i] + mueve[i];
  const zz = eje(2);
  return {
    x: marco.x + (eje(0) / zz + 0.5) * marco.ancho,
    y: marco.y + (eje(1) / zz / prop + 0.5) * marco.alto,
  };
}
