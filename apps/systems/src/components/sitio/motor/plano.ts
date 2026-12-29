/** Perspectiva: pasa de un cuadrilátero de la foto al cuadro plano que tiene pintado. */
export type Punto = readonly [number, number];
/** Esquinas en fracciones de la foto: arriba izquierda, arriba derecha, abajo derecha, abajo izquierda. */
export type Cuadrilatero = readonly [Punto, Punto, Punto, Punto];

/** Matriz por columnas que lleva (u, v, 1) de la foto a (s, t) del plano, ambos de 0 a 1. */
export function fotoAPlano([a, b, c, d]: Cuadrilatero): number[] {
  // Del cuadro unitario al cuadrilátero (Heckbert, 1989) y luego su inversa.
  const dx1 = b[0] - c[0];
  const dx2 = d[0] - c[0];
  const dy1 = b[1] - c[1];
  const dy2 = d[1] - c[1];
  const sx = a[0] - b[0] + c[0] - d[0];
  const sy = a[1] - b[1] + c[1] - d[1];
  const det = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / det;
  const h = (dx1 * sy - sx * dy1) / det;
  const m = [
    b[0] - a[0] + g * b[0], d[0] - a[0] + h * d[0], a[0],
    b[1] - a[1] + g * b[1], d[1] - a[1] + h * d[1], a[1],
    g, h, 1,
  ];
  const [A, B, C, D, E, F, G, H, I] = m;
  const inv = [
    E * I - F * H, C * H - B * I, B * F - C * E,
    F * G - D * I, A * I - C * G, C * D - A * F,
    D * H - E * G, B * G - A * H, A * E - B * D,
  ];
  // WebGL la pide por columnas.
  return [inv[0], inv[3], inv[6], inv[1], inv[4], inv[7], inv[2], inv[5], inv[8]];
}
