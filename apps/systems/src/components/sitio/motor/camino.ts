import type { P3 } from "./mallas";

const entre = (a: P3, b: P3, t: number) => [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * t) as P3;

/** Redondea las esquinas de un camino, como se dobla un tubo. */
export function doblar(puntos: P3[], radio: number, pasos = 6): P3[] {
  return puntos.flatMap((p, k) => {
    const [a, c] = [puntos[k - 1], puntos[k + 1]];
    if (!a || !c) return [p];
    const [la, lc] = [a, c].map((q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]));
    const [desde, hasta] = [entre(p, a, Math.min(0.5, radio / la)), entre(p, c, Math.min(0.5, radio / lc))];
    return Array.from({ length: pasos + 1 }, (_, i) => entre(entre(desde, p, i / pasos), entre(p, hasta, i / pasos), i / pasos));
  });
}

/** Dónde va algo que recorre el camino: de 0 (sale) a 1 (llega). También dice cuánto gira. */
export function recorrer(puntos: P3[]): { largo: number; en: (u: number) => { p: P3; giro: number } } {
  const largos = puntos.slice(1).map((p, k) => Math.hypot(...p.map((v, e) => v - puntos[k][e])));
  const largo = largos.reduce((a, b) => a + b, 0);
  return {
    largo,
    en: (u) => {
      let falta = Math.min(0.99999, Math.max(0, u)) * largo;
      let k = 0;
      while (k < largos.length - 1 && falta > largos[k]) falta -= largos[k++];
      const [a, b] = [puntos[k], puntos[k + 1]];
      return { p: entre(a, b, falta / largos[k]), giro: Math.atan2(a[2] - b[2], b[0] - a[0]) };
    },
  };
}
