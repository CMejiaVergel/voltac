import { girar, proyeccion, type Pose } from "../../escenas/motor-camara";
import { doblar } from "../../motor/camino";
import { alFrente, barra, bola, caja, ladear, lineal, mover, parar, repetir, rollo, TAU, torno, tubo, unir, type Malla, type P3 } from "../../motor/mallas";
import { abrirPintor, lugar, type Material, type Trazo } from "../../motor/pintor3d";

/** Un taller en miniatura con seis riesgos y tres cosas bien puestas. */
export type DatosTaller = Record<string, never>;
export interface EstadoTaller {
  ancho: number;
  alto: number;
  nitidez: number;
  pose: Pose;
  t: number;
  /** Lo que ya tocó: 1 si era un riesgo, −1 si estaba bien. */
  vio: Record<string, number>;
}

const pinta = (hex: string, aspera = 0.55, metal = 0): Material => [...lineal(hex), aspera, metal, 0];
const PISO = pinta("#c9cdd3", 0.5);
const PARED = pinta("#fdf6e6", 0.95);
const ZOCALO = pinta("#2f8f8b", 0.7);
const AMARILLO = pinta("#ffc21f", 0.4);
const ROJO = pinta("#e3263f", 0.32);
const NEGRO = pinta("#24262e", 0.5);
const BLANCO = pinta("#fbfaf5");
const MADERA = pinta("#d79a56", 0.75);
const CARTON = pinta("#c98f55", 0.95);
const CINTA = pinta("#ecd9b0", 0.6);
const GRIS = pinta("#9aa3ad", 0.45);
const AZUL = pinta("#2e6fe0", 0.38);
const NARANJA = pinta("#ff7f1f", 0.4);
const VERDE = pinta("#2f9a5d", 0.4);
const ACERO: Material = [0.66, 0.68, 0.71, 0.3, 0.95, 0];
const BRONCE: Material = [0.88, 0.58, 0.2, 0.3, 1, 0];
const PIEDRA = pinta("#b9bcc2", 0.9);
const LAMINA = pinta("#dfe3e6", 0.4);
const ACEITE: Material = [0.012, 0.009, 0.006, 0.05, 0, 0];

interface Cosa {
  malla: Malla;
  de: Material;
  parte?: string;
  /** Lo que da vueltas, y dónde está su eje. */
  eje?: P3;
}

const poste = (x: number, z: number, r: number, y0: number, y1: number, lados = 24) => mover(parar(rollo(y0, y1, r, lados)), { x, z });
const parado = (x: number, z: number, perfil: [number, number][], lados = 28, suave = false) => mover(parar(torno(perfil, lados, suave)), { x, z });
/** Una caja de cartón con su cinta. */
const carton = (c: P3, t: P3): [Malla, Malla] => [caja(c, t, 0.012), caja([c[0], c[1] + t[1] / 2 + 0.002, c[2]], [t[0] * 1.002, 0.006, t[2] * 0.16], 0.001)];
const gira = (ms: [Malla, Malla], f: (m: Malla) => Malla): [Malla, Malla] => [f(ms[0]), f(ms[1])];
/** Triángulo de advertencia pegado a la pared del fondo. */
const triangulo = (x: number, y: number, z: number, r: number, grueso: number) => mover(alFrente(barra([[r, 0], [-r * 0.6, r], [-r * 0.6, -r]], 0, grueso)), { x, y, z });

function cilindroDeGas(alto = 1.25): { cuerpo: Malla; valvula: Malla } {
  return {
    cuerpo: parado(0, 0, [[0, 0.0001], [0, 0.17], [alto - 0.16, 0.17], [alto - 0.05, 0.12], [alto, 0.055], [alto + 0.03, 0.0001]], 32),
    valvula: unir(poste(0, 0, 0.035, alto, alto + 0.12, 12), poste(0, 0, 0.06, alto + 0.12, alto + 0.15, 14), mover(alFrente(rollo(0, 0.09, 0.025, 10)), { y: alto + 0.07 })),
  };
}

function construir(): Cosa[] {
  const c: Cosa[] = [];
  const pon = (de: Material, malla: Malla, parte?: string) => c.push({ malla, de, parte });

  // El cuarto: piso, dos paredes y el pasillo marcado
  pon(PISO, caja([0, -0.08, 0], [6.1, 0.16, 4.5], 0.02));
  pon(PARED, unir(caja([0, 1.32, -2.24], [6.1, 2.64, 0.1], 0.01), caja([-3.04, 1.32, 0], [0.1, 2.64, 4.5], 0.01)));
  pon(ZOCALO, unir(caja([0.05, 0.42, -2.18], [6, 0.84, 0.03], 0.005), caja([-2.98, 0.42, 0.03], [0.03, 0.84, 4.4], 0.005)));
  pon(AMARILLO, unir(caja([0, 0.004, 0.42], [5.9, 0.01, 0.07], 0.002), caja([0, 0.004, 1.42], [5.9, 0.01, 0.07], 0.002)));

  // El banco con su prensa y el esmeril
  pon(MADERA, caja([-0.35, 0.88, -1.78], [2.3, 0.09, 0.72], 0.012));
  pon(NEGRO, unir(...[-1.4, 0.7].flatMap((x) => [-2.06, -1.5].map((z) => caja([x, 0.42, z], [0.08, 0.84, 0.08], 0.01))), caja([-0.35, 0.22, -1.78], [2.1, 0.05, 0.6], 0.01)));
  pon(AZUL, unir(caja([0.38, 1, -1.62], [0.2, 0.16, 0.3], 0.02), caja([0.38, 1.1, -1.44], [0.3, 0.12, 0.07], 0.01), caja([0.38, 1.1, -1.58], [0.3, 0.12, 0.07], 0.01)));
  pon(ACERO, unir(mover(alFrente(rollo(-0.12, 0.22, 0.02, 10)), { x: 0.38, y: 1.06, z: -1.4 }), tubo([[0.26, 1.06, -1.2], [0.5, 1.06, -1.2]], 0.013, 7)));
  pon(ROJO, unir(caja([-1.18, 1.03, -1.85], [0.42, 0.2, 0.24], 0.02), tubo([[-1.3, 1.13, -1.85], [-1.3, 1.2, -1.85], [-1.06, 1.2, -1.85], [-1.06, 1.13, -1.85]], 0.014, 7)));
  const [ex, ey, ez]: P3 = [-0.42, 1.14, -1.68];
  pon(VERDE, unir(mover(rollo(-0.17, 0.17, 0.125, 30), { x: ex, y: ey, z: ez }), caja([ex, 0.97, ez], [0.26, 0.12, 0.22], 0.02)), "esmeril");
  // El disco de la izquierda tiene su guarda; el de la derecha está desnudo.
  pon(AMARILLO, mover(torno([[-0.33, 0.0001], [-0.33, 0.225], [-0.21, 0.225], [-0.21, 0.1]], 34), { x: ex, y: ey, z: ez }), "esmeril");
  pon(ACERO, mover(rollo(0.17, 0.35, 0.025, 12), { x: ex, y: ey, z: ez }), "esmeril");
  c.push({ malla: unir(torno([[0.23, 0.03], [0.23, 0.2], [0.29, 0.2], [0.29, 0.03]], 34), caja([0.262, 0.1, 0], [0.066, 0.03, 0.03], 0.002)), de: PIEDRA, parte: "esmeril", eje: [ex, ey, ez] });

  // Las herramientas en su tablero
  pon(CINTA, caja([-0.42, 1.92, -2.17], [1.9, 0.78, 0.04], 0.01));
  pon(ACERO, unir(...[-1.2, -1.02, -0.86].map((x, k) => unir(tubo([[x, 1.68 + k * 0.03, -2.13], [x, 2.1, -2.13]], 0.02, 6), mover(alFrente(torno([[0, 0.03], [0, 0.055], [0.03, 0.055], [0.03, 0.03], [0, 0.03]], 18)), { x, y: 2.13, z: -2.145 }))), tubo([[-0.02, 1.72, -2.13], [-0.02, 1.98, -2.13]], 0.012, 6), tubo([[0.12, 1.72, -2.13], [0.12, 1.94, -2.13]], 0.012, 6)));
  pon(ROJO, unir(tubo([[-0.02, 1.98, -2.13], [-0.02, 2.14, -2.13]], 0.028, 8), tubo([[0.12, 1.94, -2.13], [0.12, 2.1, -2.13]], 0.028, 8)));
  pon(MADERA, tubo([[-0.55, 1.66, -2.13], [-0.55, 2.08, -2.13]], 0.02, 7));
  pon(NEGRO, unir(caja([-0.55, 2.12, -2.12], [0.22, 0.08, 0.07], 0.008), caja([0.36, 1.9, -2.13], [0.05, 0.36, 0.03], 0.006), caja([0.36, 2.1, -2.13], [0.24, 0.04, 0.03], 0.006)));

  // Dos cilindros bien puestos, con cadena, y el que está suelto
  for (const [x, de] of [[1.28, AZUL], [1.68, VERDE]] as const) {
    const g = cilindroDeGas();
    pon(de, mover(g.cuerpo, { x, z: -1.95 }));
    pon(BRONCE, mover(g.valvula, { x, z: -1.95 }));
  }
  pon(ACERO, tubo([[1.05, 0.86, -2.16], [1.09, 0.86, -1.82], [1.28, 0.85, -1.75], [1.48, 0.86, -1.8], [1.68, 0.85, -1.75], [1.87, 0.86, -1.82], [1.91, 0.86, -2.16]], 0.016, 6));
  {
    const g = cilindroDeGas();
    const suelto = (m: Malla) => mover(ladear(m, "z", -0.13), { x: 1.92, y: 0.012, z: -0.55 });
    pon(NARANJA, suelto(g.cuerpo), "cilindro");
    pon(BRONCE, suelto(g.valvula), "cilindro");
  }

  // El tablero eléctrico, cerrado y con su señal
  pon(GRIS, unir(caja([2.5, 1.42, -2.1], [0.62, 0.95, 0.18], 0.02), caja([2.5, 2.3, -2.12], [0.08, 0.8, 0.08], 0.01)), "tablero");
  pon(LAMINA, caja([2.5, 1.42, -2], [0.54, 0.86, 0.02], 0.01), "tablero");
  pon(AMARILLO, triangulo(2.5, 1.5, -1.99, 0.14, 0.012), "tablero");
  pon(NEGRO, unir(mover(alFrente(barra([[0.075, -0.012], [0.005, 0.035], [0.012, 0.004], [-0.055, 0.012], [0.004, -0.03], [-0.002, -0.004]], 0, 0.006)), { x: 2.5, y: 1.48, z: -1.977 }), caja([2.72, 1.42, -1.98], [0.02, 0.12, 0.02], 0.004)), "tablero");

  // El extintor en la pared de la izquierda y las cajas que lo tapan
  pon(ROJO, unir(parado(-2.82, 0.05, [[0.92, 0.0001], [0.92, 0.115], [1.36, 0.115], [1.44, 0.06], [1.46, 0.0001]], 26), caja([-2.97, 1.98, 0.05], [0.02, 0.34, 0.34], 0.004)), "extintor");
  pon(NEGRO, unir(poste(-2.82, 0.05, 0.03, 1.45, 1.52, 10), caja([-2.76, 1.53, 0.05], [0.2, 0.03, 0.04], 0.006), tubo([[-2.8, 1.48, 0.1], [-2.76, 1.4, 0.2], [-2.76, 1.1, 0.2]], 0.018, 7)), "extintor");
  // En la señal, el dibujo de un extintor
  pon(BLANCO, unir(caja([-2.956, 1.93, 0.08], [0.01, 0.17, 0.085], 0.002), caja([-2.956, 2.035, 0.08], [0.01, 0.045, 0.035], 0.002), caja([-2.956, 2.066, 0.055], [0.01, 0.022, 0.12], 0.002), tubo([[-2.955, 2.04, 0.06], [-2.955, 2.03, -0.02], [-2.955, 1.96, -0.045], [-2.955, 1.89, -0.045]], 0.011, 6)), "extintor");
  for (const [m, cinta] of [carton([-2.42, 0.3, 0.02], [0.62, 0.6, 0.72]), gira(carton([0, 0, 0], [0.5, 0.48, 0.52]), (q) => mover(ladear(q, "y", 0.24), { x: -2.44, y: 0.845, z: 0.08 }))]) {
    pon(CARTON, m, "extintor");
    pon(CINTA, cinta, "extintor");
  }

  // El estante, con una caja asomada
  const [sx, sz] = [-2.66, -1.4];
  pon(AZUL, unir(...[-0.28, 0.28].flatMap((dx) => [-0.6, 0.6].map((dz) => caja([sx + dx, 0.98, sz + dz], [0.05, 1.96, 0.05], 0.006))), ...[0.2, 0.95, 1.7].map((y) => caja([sx, y, sz], [0.62, 0.05, 1.26], 0.008))));
  for (const [m, cinta] of [carton([sx, 0.44, sz - 0.28], [0.46, 0.42, 0.44]), carton([sx, 1.16, sz + 0.26], [0.46, 0.36, 0.48])]) {
    pon(CARTON, m);
    pon(CINTA, cinta);
  }
  pon(ROJO, unir(...[-0.42, -0.12].map((dz) => parado(sx + 0.02, sz + dz, [[0.975, 0.0001], [0.975, 0.1], [1.2, 0.1], [1.2, 0.0001]], 22))));
  pon(AMARILLO, parado(sx, sz + 0.28, [[0.225, 0.0001], [0.225, 0.13], [0.5, 0.13], [0.5, 0.0001]], 24));
  for (const [k, m] of gira(carton([0, 0, 0], [0.52, 0.42, 0.5]), (q) => mover(ladear(ladear(q, "z", -0.2), "y", -0.16), { x: sx + 0.36, y: 1.9, z: sz + 0.18 })).entries()) pon(k ? CINTA : CARTON, m, "caja");

  // Cascos en su gancho
  pon(MADERA, caja([-2.95, 1.62, 1.35], [0.05, 0.1, 1.3], 0.01), "cascos");
  const casco: [number, number][] = [[0, 0.0001], [0, 0.215], [0.025, 0.215], [0.03, 0.17], ...Array.from({ length: 9 }, (_, k) => [0.05 + 0.15 * Math.sin((k / 8) * (Math.PI / 2)), Math.max(0.0001, 0.165 * Math.cos((k / 8) * (Math.PI / 2)))] as [number, number])];
  for (const [z, de] of [[0.92, AMARILLO], [1.35, BLANCO], [1.78, AZUL]] as const) pon(de, unir(mover(torno(casco, 30), { x: -2.9, y: 1.5, z }), caja([-2.79, 1.5, z], [0.16, 0.03, 0.03], 0.006)), "cascos");

  // La caneca con tapa
  pon(ROJO, parado(-2.35, 1.86, [[0, 0.0001], [0, 0.2], [0.56, 0.23], [0.56, 0.0001]], 32), "caneca");
  pon(ACERO, unir(parado(-2.35, 1.86, [[0.56, 0.245], [0.6, 0.245], [0.68, 0.1], [0.69, 0.0001]], 32), tubo([[-2.42, 0.68, 1.86], [-2.42, 0.74, 1.86], [-2.28, 0.74, 1.86], [-2.28, 0.68, 1.86]], 0.014, 7)), "caneca");
  pon(AMARILLO, parado(-2.35, 1.86, [[0.26, 0.214], [0.26, 0.219], [0.36, 0.223], [0.36, 0.218]], 32), "caneca");

  // El aceite, con el tarro que lo regó
  const charco = Array.from({ length: 40 }, (_, k) => {
    const a = (k / 40) * TAU;
    const r = 0.36 + 0.07 * Math.sin(a * 2 + 0.6) + 0.05 * Math.sin(a * 5 + 2) + 0.03 * Math.sin(a * 7);
    return [r * Math.cos(a) * 0.78, r * Math.sin(a) * 1.1] as [number, number];
  });
  pon(ACEITE, mover(parar(barra(charco, 0.0, 0.014)), { x: -0.95, z: 0.95 }), "aceite");
  pon(AZUL, mover(ladear(unir(rollo(-0.15, 0.15, 0.1, 24), rollo(0.15, 0.2, 0.035, 14)), "y", 0.5), { x: -1.42, y: 0.1, z: 0.78 }), "aceite");

  // El cable atravesado hasta la soldadora
  pon(NARANJA, tubo(doblar([[1.02, 0.42, -2.16], [1.02, 0.42, -1.5], [1.0, 0.025, -1.2], [0.55, 0.025, -0.3], [1.25, 0.025, 0.5], [0.45, 0.025, 1.1], [0.95, 0.025, 1.62], [1.3, 0.2, 1.7]], 0.42, 10), 0.024, 8), "cable");
  pon(BLANCO, caja([1.02, 0.42, -2.155], [0.16, 0.2, 0.03], 0.01));
  pon(ROJO, caja([1.62, 0.36, 1.78], [0.62, 0.42, 0.36], 0.03));
  pon(NEGRO, unir(...[1.42, 1.82].flatMap((x) => [1.6, 1.96].map((z) => mover(alFrente(rollo(-0.025, 0.025, 0.075, 18)), { x, y: 0.075, z }))), tubo([[1.36, 0.56, 1.78], [1.36, 0.66, 1.78], [1.88, 0.66, 1.78], [1.88, 0.56, 1.78]], 0.018, 7), caja([1.62, 0.42, 1.965], [0.4, 0.18, 0.012], 0.004)));
  pon(BLANCO, unir(...[1.52, 1.72].map((x) => mover(alFrente(rollo(0, 0.02, 0.04, 16)), { x, y: 0.43, z: 1.97 }))));
  // Una butaca, para que no todo sea una pista
  pon(NEGRO, unir(poste(0.12, -1.02, 0.03, 0.05, 0.56, 10), repetir(5, (k) => tubo([[0.12, 0.06, -1.02], [0.12 + 0.24 * Math.cos((k / 5) * TAU), 0.03, -1.02 + 0.24 * Math.sin((k / 5) * TAU)]], 0.018, 6))));
  pon(AZUL, parado(0.12, -1.02, [[0.56, 0.0001], [0.56, 0.19], [0.62, 0.2], [0.65, 0.17], [0.65, 0.0001]], 28));
  return c;
}

export async function abrirTaller(lienzo: OffscreenCanvas): Promise<(e: EstadoTaller) => void> {
  const cosas = construir();
  const chispa = cosas.length;
  const pintar = await abrirPintor(lienzo, [...cosas.map((c) => c.malla), bola(0.013, 0, 0, 0)], { bajo: [0.24, 0.2, 0.24], alto: [0.4, 0.38, 0.42], radio: 4 });
  const quieto = lugar([0, 0, 0]);
  return ({ ancho, alto, nitidez, pose, t, vio }) => {
    if (!ancho || !pose) return;
    const trazos: Trazo[] = cosas.map((c, malla) => {
      const v = c.parte ? (vio?.[c.parte] ?? 0) : 0;
      return { malla, material: c.de, lugar: c.eje ? lugar(c.eje, "x", t * 21) : quieto, enciende: v ? (v > 0 ? [0.93, 0.05, 0.27, 0.62] : [0.05, 0.62, 0.33, 0.55]) : undefined };
    });
    // Lo que salta del disco
    for (let i = 0; i < 12; i++) {
      const u = (t * 1.9 + i * 0.283) % 1;
      const lado = Math.sin(i * 12.9) * 0.16;
      trazos.push({ malla: chispa, material: AMARILLO, lugar: lugar([-0.16 + lado * u, 1.0 + 0.42 * u - 1.15 * u * u, -1.48 + 0.62 * u]), enciende: [1, 0.85, 0.3, 1], sinSombra: true });
    }
    pintar({ ancho, alto, nitidez, giro: girar(pose), proyeccion: proyeccion(pose, ancho, alto) }, trazos);
  };
}
