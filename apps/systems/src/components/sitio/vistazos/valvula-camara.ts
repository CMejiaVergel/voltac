import { enPantalla, type Pose } from "../escenas/motor-camara";

/**
 * Dónde queda la válvula en su recuadro. El vástago es el eje Y y la tubería corre por X.
 * Una unidad son veinte centímetros de una válvula de verdad.
 */

/** Cómo queda en reposo. La imagen de respaldo sale con el mismo giro. */
export const REPOSO = { lado: 0.6, frente: 0.3 };

/** De la brida al vástago. La tubería se sale por los lados a propósito. */
const ANCHO = 1.62;
const ALTO = 3.42;

export function encuadrar(giro: { lado: number; frente: number }, ancho: number, alto: number, cerca = 1): Pose {
  // El tamaño no depende del giro: si no, respiraría al moverla.
  const escala = Math.min(alto / ALTO, ancho / ANCHO) * cerca;
  return { ...giro, rueda: 0, escala, x: ancho / 2, y: alto * 0.515, eje: 0 };
}

/** Dónde cuelga la placa: el centro y lo que mide hacia la derecha y hacia arriba. */
const PLACA = { centro: [-0.1, 0.56, 0.3], ancho: 1.05, alto: 0.42 } as const;

/** El empaque que le cambiaron, alrededor del vástago. */
export const dondeEmpaque = (pose: Pose) => enPantalla(pose, [0.085, 0.16, 0]);

/** Pega un elemento de la página a la válvula, como si estuviera atornillado. */
export function pegarPlaca(pose: Pose, ancho: number, alto: number): string {
  const [x, y, z] = PLACA.centro;
  const o = enPantalla(pose, [x, y, z]);
  const a = enPantalla(pose, [x + PLACA.ancho, y, z]);
  const b = enPantalla(pose, [x, y - PLACA.alto, z]);
  const n = (v: number) => v.toFixed(4);
  return `matrix(${n((a[0] - o[0]) / ancho)}, ${n((a[1] - o[1]) / ancho)}, ${n((b[0] - o[0]) / alto)}, ${n((b[1] - o[1]) / alto)}, ${o[0].toFixed(2)}, ${o[1].toFixed(2)}) translate(-50%, -50%)`;
}
