/**
 * Dónde queda el motor en la pantalla. Lo usan el hilo que lo dibuja y la página,
 * que pone cada letrero justo sobre su pieza.
 *
 * El eje del motor es X: la salida del eje a la izquierda, el ventilador a la derecha.
 */
export interface Pose {
  /** Giros en radianes: de lado, de frente y sobre la pantalla. */
  lado: number;
  frente: number;
  rueda: number;
  /** Píxeles por unidad. El radio del motor es más o menos 1. */
  escala: number;
  /** Dónde queda el pivote, en píxeles, y qué punto del eje es. */
  x: number;
  y: number;
  eje: number;
}

export type Matriz = Float32Array;

/** Qué tanto se nota la perspectiva. */
const FUGA = 1 / 24;

/** Cuánto se corre cada pieza al abrirse, en orden: sale primero la de afuera. */
export const PIEZAS = {
  tapaEje: { corre: -5.95, desde: 0, hasta: 0.62 },
  rodamientoEje: { corre: -5.0, desde: 0.06, hasta: 0.68 },
  rotor: { corre: -4.55, desde: 0.12, hasta: 0.82 },
  estator: { corre: -2.35, desde: 0.24, hasta: 0.92 },
  carcasa: { corre: 0, desde: 0, hasta: 1 },
  tapaCaja: { corre: 0, desde: 0.3, hasta: 0.9 },
  rodamientoVentilador: { corre: 0.72, desde: 0.2, hasta: 0.9 },
  tapaVentilador: { corre: 1.35, desde: 0.12, hasta: 0.8 },
  ventilador: { corre: 2.3, desde: 0.06, hasta: 0.72 },
  cubierta: { corre: 3.05, desde: 0, hasta: 0.62 },
} as const;
export type Pieza = keyof typeof PIEZAS;

const suave = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** De 0 (armado) a 1 (abierto) para una pieza, con su turno. */
export function salida(pieza: Pieza, abre: number): number {
  const { desde, hasta } = PIEZAS[pieza];
  return suave(Math.min(1, Math.max(0, (abre - desde) / (hasta - desde))));
}

/** Giro de la pose, en columnas: x derecha, y arriba, z hacia quien mira. */
export function girar({ lado, frente, rueda }: Pose): number[] {
  const [sl, cl, sf, cf, sr, cr] = [Math.sin(lado), Math.cos(lado), Math.sin(frente), Math.cos(frente), Math.sin(rueda), Math.cos(rueda)];
  // rueda · frente · lado
  const a = [cl, sf * sl, -cf * sl];
  const b = [0, cf, sf];
  const c = [sl, -sf * cl, cf * cl];
  return [a, b, c].flatMap(([x, y, z]) => [cr * x - sr * y, sr * x + cr * y, z]);
}

/** Lleva un punto del modelo a la pantalla, en píxeles. */
export function enPantalla(pose: Pose, [x, y, z]: readonly number[]): [number, number] {
  const m = girar(pose);
  const dx = x - pose.eje;
  const px = m[0] * dx + m[3] * y + m[6] * z;
  const py = m[1] * dx + m[4] * y + m[7] * z;
  const pz = m[2] * dx + m[5] * y + m[8] * z;
  const w = 1 - pz * FUGA;
  return [pose.x + (pose.escala * px) / w, pose.y - (pose.escala * py) / w];
}

/** Discos que marcan el contorno del motor: pieza, x, radio. Y las puntas que se salen de ellos. */
const CONTORNO: [Pieza, number, number][] = [
  ["tapaEje", -1.48, 0.55],
  ["tapaEje", -1.13, 1.01],
  ["rotor", -2.45, 0.14],
  ["carcasa", -1.15, 1.09],
  ["carcasa", 1.15, 1.09],
  ["cubierta", 1.28, 1.12],
  ["cubierta", 2.18, 0.95],
];
const PUNTAS: [number, number, number][] = [-0.95, 0.95].flatMap((x) => [-1.12, 1.12].map((z) => [x, -1.26, z] as [number, number, number])).concat([[-0.35, 1.47, 0]]);

/**
 * Pone el motor lo más grande que quepa en un recuadro, sin cambiarle el giro.
 * La fuga se mide en unidades del modelo: por eso basta con medirlo una vez.
 */
export function encajar(giro: Pick<Pose, "lado" | "frente" | "rueda">, abre: number, caja: { x: number; y: number; ancho: number; alto: number }): Pose {
  const base: Pose = { ...giro, escala: 1, x: 0, y: 0, eje: abre ? -1.05 : -0.12 };
  const puntos = CONTORNO.flatMap(([pieza, x, r]) =>
    Array.from({ length: 16 }, (_, k) => {
      const a = (k / 8) * Math.PI;
      return enPantalla(base, [x + PIEZAS[pieza].corre * salida(pieza, abre), r * Math.cos(a), r * Math.sin(a)]);
    }),
  ).concat(PUNTAS.map((p) => enPantalla(base, p)));
  const xs = puntos.map((p) => p[0]);
  const ys = puntos.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const escala = Math.min(caja.ancho / (x1 - x0), caja.alto / (y1 - y0));
  return { ...base, escala, x: caja.x + caja.ancho / 2 - (escala * (x0 + x1)) / 2, y: caja.y + caja.alto / 2 - (escala * (y0 + y1)) / 2 };
}

/** La misma cuenta, como matriz para la gráfica. Va del espacio ya girado al recorte. */
export function proyeccion(pose: Pose, ancho: number, alto: number): Matriz {
  const s = pose.escala;
  const cx = (pose.x / ancho) * 2 - 1;
  const cy = 1 - (pose.y / alto) * 2;
  // prettier-ignore
  return new Float32Array([
    (2 * s) / ancho, 0, 0, 0,
    0, (2 * s) / alto, 0, 0,
    -cx * FUGA, -cy * FUGA, -1 / 18, -FUGA,
    cx, cy, 0, 1,
  ]);
}

export function mezclarPoses(a: Pose, b: Pose, t: number): Pose {
  const m = (x: number, y: number) => x + (y - x) * t;
  return {
    lado: m(a.lado, b.lado),
    frente: m(a.frente, b.frente),
    rueda: m(a.rueda, b.rueda),
    escala: a.escala * Math.pow(b.escala / a.escala, t),
    x: m(a.x, b.x),
    y: m(a.y, b.y),
    eje: m(a.eje, b.eje),
  };
}
