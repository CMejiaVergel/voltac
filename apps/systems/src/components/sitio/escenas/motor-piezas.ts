import { aletas, aro, barra, bola, caja, mover, parar, redondo, repetir, TAU, tornillo, torno, tubo, unir, type Malla, type P3 } from "../motor/mallas";
import type { Pieza } from "./motor-camara";

/**
 * Las piezas de un motor eléctrico, hechas con cuentas: no se baja ningún modelo.
 *
 * Todo gira alrededor del eje X. La carcasa mide 1 de radio y va de −1.15 a 1.15.
 */
function rodamiento(x: number): { acero: Malla; bolas: Malla } {
  const w = 0.13;
  return {
    acero: unir(
      torno([[x - w, 0.36], [x - w, 0.425], [x - w + 0.03, 0.45], [x + w - 0.03, 0.45], [x + w, 0.425], [x + w, 0.36], [x - w, 0.36]], 60),
      torno([[x - w, 0.19], [x - w, 0.265], [x + w, 0.265], [x + w, 0.19], [x - w, 0.19]], 60),
    ),
    bolas: repetir(10, (k) => {
      const a = (k / 10) * TAU;
      return bola(0.071, x, 0.312 * Math.cos(a), 0.312 * Math.sin(a));
    }),
  };
}

/** Las cabezas del bobinado: manojos de cobre que salen de una ranura y entran en otra. */
function bobinas(x: number, s: 1 | -1): Malla {
  const cuantas = 24;
  return repetir(cuantas, (k) => {
    const a0 = (k / cuantas) * TAU;
    const abre = (6 / cuantas) * TAU;
    const camino: P3[] = [];
    for (let j = 0; j <= 14; j++) {
      const t = j / 14;
      const alto = Math.sin(t * Math.PI);
      const a = a0 + abre * (t - 0.5 + 0.16 * Math.sin(t * TAU) * -1);
      const r = 0.655 + 0.115 * t + 0.02 * alto;
      camino.push([x + s * (0.34 * Math.pow(alto, 0.62) - 0.05), r * Math.cos(a), r * Math.sin(a)]);
    }
    return tubo(camino, 0.052, 6);
  });
}

export type Acabado = "pintura" | "oscuro" | "acero" | "lamina" | "aluminio" | "cobre" | "plastico" | "ambar" | "bronce";
export interface Parte {
  pieza: Pieza;
  acabado: Acabado;
  /** Gira con el eje. */
  gira?: boolean;
  /** Se levanta al abrirse, en vez de correrse. */
  sube?: number;
  malla: Malla;
}

export function construirMotor(): Parte[] {
  const cuatro = [0.25, 0.75, 1.25, 1.75].map((v) => v * Math.PI);

  /* La tapa de cada lado: plato con nervios y el alojamiento del rodamiento */
  const tapa = (s: 1 | -1) => {
    const x = s * 1.15;
    const plato = torno(
      ([[0.06, 0.2], [0.33, 0.2], [0.33, 0.5], [0.3, 0.54], [0.24, 0.56], [0.2, 0.72], [0.13, 0.94], [0.08, 1.01], [-0.02, 1.01], [-0.02, 0.88], [0.02, 0.86], [0.05, 0.48], [-0.1, 0.46], [-0.1, 0.42], [0.06, 0.42], [0.06, 0.2]] as [number, number][])
        .map(([dx, r]) => [x + s * dx, r] as [number, number])
        [s > 0 ? "slice" : "reverse"](),
      72,
    );
    const nervios = repetir(8, (k) => mover(caja([x + s * 0.19, 0.72, 0], [0.17, 0.4, 0.055], 0.015), { a: (k / 8) * TAU }));
    return { hierro: unir(plato, nervios), tornillos: repetir(4, (k) => tornillo(x + s * 0.1, 0.92, cuatro[k], s)) };
  };
  const eje = tapa(-1);
  const atras = tapa(1);
  const rEje = rodamiento(-1.27);
  const rAtras = rodamiento(1.27);

  /* La carcasa, con sus aletas, las patas y el cáncamo */
  const cuerpo = barra(aletas(44, 0.965, 1.085, 0.42), -1.02, 1.02, { hueco: 0.9, sombra: (r) => Math.min(1, 0.32 + Math.max(0, r - 0.965) * 6.2) });
  const cuellos = unir(
    torno([[-1.15, 0.9], [-1.15, 1.03], [-1.0, 1.03], [-1.0, 0.95]], 72),
    torno([[1.0, 0.95], [1.0, 1.03], [1.15, 1.03], [1.15, 0.9]], 72),
  );
  const interior = torno([[1.15, 0.9], [-1.15, 0.9]], 64, false, 0.55);
  const patas = unir(
    ...[-0.72, 0.72].flatMap((x) => [-1, 1].map((z) => unir(caja([x, -1.2, z * 0.86], [0.46, 0.12, 0.52], 0.02), caja([x, -1.0, z * 0.66], [0.36, 0.42, 0.12], 0.02)))),
  );
  const cancamo = unir(
    tubo(Array.from({ length: 28 }, (_, k) => [-0.35 + 0.13 * Math.cos((k / 28) * TAU), 1.3 + 0.13 * Math.sin((k / 28) * TAU), 0] as P3), 0.042, 10, true),
    mover(parar(torno([[1.04, 0.11], [1.14, 0.11], [1.17, 0.06], [1.17, 0.001]], 24)), { x: -0.35 }),
  );
  const cajaBornes = unir(
    caja([0.28, 0.42, 1.12], [0.84, 0.72, 0.1], 0.02),
    ...([[0.28, 0.76, 0.84, 0.05], [0.28, 0.08, 0.84, 0.05]] as const).map(([x, y, w, h]) => caja([x, y, 1.27], [w, h, 0.3], 0.012)),
    ...[-0.115, 0.675].map((x) => caja([x, 0.42, 1.27], [0.05, 0.72, 0.3], 0.012)),
  );
  const bornes = unir(...[0, 1, 2].flatMap((c) => [0, 1].map((f) => mover(parar(torno([[-0.08, 0.05], [0.09, 0.05], [0.09, 0.024], [0.17, 0.024], [0.17, 0.001]], 14)), { x: 0.06 + c * 0.22, y: 0.3 + f * 0.24, z: 1.3 }))));
  const puentes = unir(...[0, 1, 2].map((c) => caja([0.06 + c * 0.22, 0.42, 1.25], [0.07, 0.34, 0.03], 0.008)));
  const tapita = unir(caja([0.28, 0.42, 1.45], [0.88, 0.78, 0.07], 0.022), caja([0.28, 0.42, 1.495], [0.66, 0.56, 0.03], 0.012));

  /* El estator: láminas de hierro con el cobre adentro */
  const nucleo = barra(redondo(0.885, 72), -0.78, 0.78, { hueco: 0.6 });
  const anima = torno([[0.78, 0.6], [-0.78, 0.6]], 64, false, 0.5);

  /* El rotor y su eje */
  const jaula = barra(aletas(30, 0.535, 0.572, 0.62), -0.74, 0.74, { sombra: (r) => (r < 0.55 ? 0.45 : 1), torcida: 0.24 });
  const anillos = unir(
    ...([-1, 1] as const).map((s) => torno((([[0.74, 0.3], [0.74, 0.55], [0.9, 0.55], [0.92, 0.52], [0.92, 0.34], [0.9, 0.3]] as [number, number][]).map(([x, r]) => [s * x, r]) as [number, number][])[s > 0 ? "slice" : "reverse"](), 60)),
    ...([-1, 1] as const).map((s) => repetir(10, (k) => mover(caja([s * 0.99, 0.44, 0], [0.16, 0.15, 0.035], 0.008), { a: (k / 10) * TAU }))),
  );
  const flecha = torno([[-2.45, 0.001], [-2.45, 0.14], [-2.41, 0.165], [-1.46, 0.165], [-1.46, 0.19], [-1.1, 0.19], [-1.1, 0.235], [1.1, 0.235], [1.1, 0.19], [1.46, 0.19], [1.46, 0.13], [1.98, 0.13], [2.0, 0.11], [2.0, 0.001]], 40);
  const cuna = caja([-2.05, 0.165, 0], [0.62, 0.09, 0.085], 0.012);

  /* El ventilador y la cubierta que lo protege */
  const cubo = torno([[1.6, 0.13], [1.6, 0.25], [1.64, 0.27], [1.86, 0.27], [1.9, 0.24], [1.9, 0.13]], 36);
  const plato = torno([[1.6, 0.25], [1.575, 0.82], [1.6, 0.82], [1.63, 0.26]], 56);
  const aspas = repetir(9, (k) => mover(caja([1.76, 0.54, 0], [0.31, 0.56, 0.035], 0.008), { a: (k / 9) * TAU }));
  const concha = unir(
    torno([[1.28, 1.05], [1.28, 1.1], [1.34, 1.115], [2.02, 1.06], [2.13, 1.0], [2.17, 0.93], [2.17, 0.89]], 72, true),
    torno([[2.13, 0.89], [2.09, 0.95], [2.0, 1.03], [1.34, 1.085], [1.28, 1.05]], 72, true, 0.55),
  );
  const rejilla = unir(
    ...[0.2, 0.34, 0.48, 0.62, 0.76, 0.9].map((r) => aro(2.15, r, 0.017, 60, 6)),
    repetir(8, (k) => mover(caja([2.15, 0.52, 0], [0.03, 0.78, 0.034], 0.006), { a: ((k + 0.5) / 8) * TAU })),
    torno([[2.13, 0.001], [2.13, 0.2], [2.18, 0.2], [2.18, 0.001]], 30),
  );

  return [
    { pieza: "carcasa", acabado: "pintura", malla: unir(cuerpo, cuellos, patas, cajaBornes) },
    { pieza: "carcasa", acabado: "oscuro", malla: interior },
    { pieza: "carcasa", acabado: "acero", malla: cancamo },
    { pieza: "carcasa", acabado: "bronce", malla: unir(bornes, puentes) },
    { pieza: "tapaCaja", acabado: "pintura", sube: 1.05, malla: tapita },
    { pieza: "estator", acabado: "lamina", malla: unir(nucleo, anima) },
    { pieza: "estator", acabado: "cobre", malla: unir(bobinas(0.78, 1), bobinas(-0.78, -1)) },
    { pieza: "rotor", acabado: "lamina", gira: true, malla: jaula },
    { pieza: "rotor", acabado: "aluminio", gira: true, malla: anillos },
    { pieza: "rotor", acabado: "acero", gira: true, malla: unir(flecha, cuna) },
    { pieza: "rodamientoEje", acabado: "acero", malla: rEje.acero },
    { pieza: "rodamientoEje", acabado: "ambar", gira: true, malla: rEje.bolas },
    { pieza: "rodamientoVentilador", acabado: "acero", malla: rAtras.acero },
    { pieza: "rodamientoVentilador", acabado: "ambar", gira: true, malla: rAtras.bolas },
    { pieza: "tapaEje", acabado: "pintura", malla: eje.hierro },
    { pieza: "tapaEje", acabado: "acero", malla: eje.tornillos },
    { pieza: "tapaVentilador", acabado: "pintura", malla: atras.hierro },
    { pieza: "tapaVentilador", acabado: "acero", malla: atras.tornillos },
    { pieza: "ventilador", acabado: "plastico", gira: true, malla: unir(cubo, plato, aspas) },
    { pieza: "cubierta", acabado: "pintura", malla: unir(concha, rejilla) },
  ];
}
