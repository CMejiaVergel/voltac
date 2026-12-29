import { girar, proyeccion, type Pose } from "../../escenas/motor-camara";
import { alFrente, aro, barra, bola, caja, lineal, mover, parar, repetir, rollo, TAU, tornillo, torno, tubo, unir, type Malla, type P3 } from "../../motor/mallas";
import { abrirPintor, lugar, type Material, type Trazo } from "../../motor/pintor3d";

/**
 * Una caldera pirotubular de tres pasos, abierta por la mitad.
 *
 * Está hecha con cuentas, con las proporciones de una de verdad: el hogar abajo, la cámara
 * trasera rodeada de agua, dos vueltas de tubos y el vapor arriba. El frente queda a la izquierda.
 */
export type DatosCaldera = Record<string, never>;
export interface EstadoCaldera {
  ancho: number;
  alto: number;
  nitidez: number;
  pose: Pose;
  /** 0 cerrada, 1 abierta. */
  abre: number;
  /** Segundos que lleva andando: mueve la llama, los gases y las burbujas. */
  t: number;
  /** La parte escogida. */
  toca: string;
  /** De 0 a 1: el pulso con el que se enciende. */
  late: number;
}

const R = 1.3;
const NIVEL = 0.66;
const HOGAR = { y: -0.62, r: 0.41 };
const CAMARA = { y: -0.42, r: 0.68, x0: 1.24, x1: 1.72 };
/** Alturas de los tubos del segundo y del tercer paso. */
const SEGUNDO = [-0.1, 0.07];
const TERCERO = [0.34, 0.51];
const FRENTE = -2;
const FONDO = 2;

const pinta = (hex: string, aspera = 0.45): Material => [...lineal(hex), aspera, 0, 0];
const VERDE = pinta("#1f8a5b", 0.32);
const VERDE_HONDO = pinta("#14623f", 0.4);
const ACERO: Material = [0.62, 0.64, 0.67, 0.32, 1, 0];
const TUBERIA: Material = [0.5, 0.52, 0.55, 0.42, 0.9, 0];
const AMARILLO = pinta("#ffbe2e", 0.35);
const ROJO = pinta("#e3163f", 0.32);
const NEGRO = pinta("#23262e", 0.6);
const BLANCO = pinta("#f7f5ee", 0.4);
const BASE = pinta("#fff6ea", 0.85);

/* Lo que va lleno se ve plano al cortarlo, como en una lámina de libro. */
type Lleno = readonly [number, number, number];
const lleno = (hex: string): Lleno => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16) / 255) as unknown as Lleno;
const AGUA = lleno("#2f86f0");
const VAPOR = lleno("#dcebfa");
/** Los gases se van enfriando: de amarillo a pardo. */
const GAS = { llama: lleno("#ffb424"), camara: lleno("#ff8f1c"), segundo: lleno("#ff7a1f"), frente: lleno("#f0602c"), tercero: lleno("#d9512f"), salida: lleno("#b4574a") };
const ROSA = lleno("#ee1550");

interface Cuerpo {
  malla: Malla;
  de: Material;
  parte?: string;
  corta?: boolean;
  lleno?: Lleno;
  /** Vueltas por segundo alrededor de su propio eje, a la altura `y`. */
  gira?: number;
  y?: number;
}

/** Un tubo con pared: se ve el espesor cuando se corta. */
const cano = (x0: number, x1: number, fuera: number, dentro: number, y = 0, z = 0, lados = 20) => mover(torno([[x0, dentro], [x0, fuera], [x1, fuera], [x1, dentro], [x0, dentro]], lados), { y, z });

/** Lo que llena un cilindro acostado por debajo o por encima del nivel. */
function porcion(r: number, x0: number, x1: number, abajo: boolean): Malla {
  const a = Math.acos(NIVEL / r);
  const [de, hasta] = abajo ? [a, TAU - a] : [-a, a];
  const n = abajo ? 60 : 24;
  const s = Array.from({ length: n + 1 }, (_, k) => {
    const g = de + ((hasta - de) * k) / n;
    return [r * Math.cos(g) - (abajo ? 0 : NIVEL), r * Math.sin(g)] as [number, number];
  });
  return mover(barra(s, x0, x1), { y: abajo ? 0 : NIVEL });
}

/** Una llama con lenguas: al girar sobre su eje, tiembla. */
function llama(largo: number, radio: number, lenguas: number): Malla {
  const m: Malla = { p: [], n: [], o: [], i: [] };
  const [pasos, lados] = [26, 36];
  for (let k = 0; k <= pasos; k++) {
    const u = k / pasos;
    const base = radio * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.62)), 0.75) + (k === 0 ? 0 : 0.0005);
    for (let j = 0; j <= lados; j++) {
      const a = (j / lados) * TAU;
      const r = Math.max(0.0002, base * (1 + (0.1 + 0.22 * u) * Math.sin(lenguas * a + u * 11)));
      m.p.push(u * largo, r * Math.cos(a), r * Math.sin(a));
      m.n.push(0.25 * (u - 0.4), Math.cos(a), Math.sin(a));
      m.o.push(1);
    }
  }
  for (let k = 0; k < pasos; k++) {
    for (let j = 0; j < lados; j++) {
      const a = k * (lados + 1) + j;
      const b = a + lados + 1;
      m.i.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  return m;
}

/** Una brida: disco con tornillos, mirando hacia arriba. */
const brida = (r: number, y: number, x: number, z = 0) =>
  mover(parar(unir(rollo(y, y + 0.05, r, 28), repetir(6, (k) => tornillo(y + 0.05, r * 0.76, (k / 6) * TAU, 1, 0.026)))), { x, z });

/** Un volante de válvula, acostado, con sus radios. */
const volante = (r: number, y: number) =>
  parar(unir(aro(y, r, 0.026, 32, 7), repetir(3, (k) => { const a = (k / 3) * TAU; return tubo([[y, 0, 0], [y, r * Math.cos(a), r * Math.sin(a)]], 0.017, 6); }), rollo(y - 0.03, y + 0.04, 0.05, 14)));

function tubos(filas: number[], x0: number, x1: number, anchos: number[]): { y: number; z: number; x0: number; x1: number }[] {
  return filas.flatMap((y, f) => {
    const n = Math.floor(anchos[f] / 0.15);
    return Array.from({ length: n * 2 + 1 }, (_, k) => ({ y, z: (k - n) * 0.15, x0, x1 }));
  });
}

function construir(): Cuerpo[] {
  const enSegundo = tubos(SEGUNDO, FRENTE, CAMARA.x0 + 0.03, [0.46, 0.4]);
  const enTercero = tubos(TERCERO, FRENTE, FONDO, [1, 0.96]);
  const hogar: [number, number][] = Array.from({ length: 121 }, (_, k) => {
    const x = FRENTE + ((CAMARA.x0 + 0.03 - FRENTE) * k) / 120;
    return [x, HOGAR.r + 0.018 * Math.sin((k / 120) * TAU * 15)];
  });
  const seguridad = (x: number) =>
    unir(
      mover(parar(unir(rollo(R - 0.02, R + 0.2, 0.075, 18), rollo(R + 0.3, R + 0.5, 0.12, 22), rollo(R + 0.5, R + 0.86, 0.072, 18), rollo(R + 0.86, R + 0.93, 0.09, 18))), { x }),
      brida(0.15, R + 0.16, x),
      brida(0.15, R + 0.24, x),
      tubo([[x, R + 0.4, 0], [x, R + 0.4, -0.2], [x, R + 0.44, -0.3], [x, R + 1.15, -0.32]], 0.075, 14),
    );
  const valvula = unir(
    mover(parar(unir(rollo(R - 0.02, R + 0.22, 0.12, 22), rollo(R + 0.6, R + 0.72, 0.13, 22), rollo(R + 0.72, R + 1.02, 0.035, 12))), { x: 0.42 }),
    bola(0.22, 0.42, R + 0.45, 0),
    brida(0.23, R + 0.2, 0.42),
    brida(0.17, R + 0.6, 0.42),
    mover(alFrente(rollo(-0.42, -0.1, 0.12, 22)), { x: 0.42, y: R + 0.45 }),
  );
  // Medio anillo de silla a cada lado, sobre dos vigas
  const silla = (x: number) => {
    const s: [number, number][] = [...Array.from({ length: 19 }, (_, k) => { const a = Math.PI - 0.85 + (1.7 * k) / 18; return [R * 1.004 * Math.cos(a) + 1.3, R * 1.004 * Math.sin(a)] as [number, number]; }).reverse(), [-0.35, -0.98], [-0.35, 0.98]];
    return mover(barra(s, x - 0.09, x + 0.09), { y: -1.3 });
  };
  const luna = -1.9; // donde queda el piso
  return [
    // Afuera
    { malla: torno([[FRENTE, R - 0.07], [FRENTE, R], [FONDO, R], [FONDO, R - 0.07]], 84), de: VERDE, corta: true },
    { malla: torno([[FONDO, R - 0.075], [FRENTE, R - 0.075]], 84), de: ACERO, corta: true },
    { malla: unir(...[-1.35, 0, 1.35].map((x) => cano(x - 0.045, x + 0.045, R + 0.014, R - 0.01, 0, 0, 84))), de: ACERO, corta: true },
    { malla: unir(torno([[-2.42, 0.001], [-2.42, 1.2], [-2.36, R], [FRENTE, R]], 72), torno([[FONDO, R], [2.36, R], [2.42, 1.2], [2.42, 0.001]], 72)), de: VERDE_HONDO, corta: true },
    { malla: unir(torno([[FRENTE, R - 0.075], [-2.34, R - 0.075], [-2.35, 0.001]], 72), torno([[2.35, 0.001], [2.34, R - 0.075], [FONDO, R - 0.075]], 72)), de: ACERO, corta: true },
    { malla: unir(repetir(20, (k) => tornillo(-2.42, 1.08, (k / 20) * TAU + 0.08, -1, 0.045)), repetir(20, (k) => tornillo(2.42, 1.08, (k / 20) * TAU + 0.08, 1, 0.045))), de: ACERO, corta: true },
    { malla: unir(silla(-1.35), silla(1.35), caja([0, luna + 0.13, 0.78], [4.7, 0.2, 0.2], 0.02), caja([0, luna + 0.13, -0.78], [4.7, 0.2, 0.2], 0.02)), de: NEGRO },
    { malla: caja([-0.28, luna - 0.06, 0], [5.9, 0.16, 3], 0.05), de: BASE },
    // Adentro
    { malla: porcion(R - 0.085, FRENTE + 0.02, FONDO - 0.02, true), de: pinta("#2f86f0", 0.12), parte: "agua", corta: true, lleno: AGUA },
    { malla: porcion(R - 0.085, FRENTE + 0.02, FONDO - 0.02, false), de: BLANCO, parte: "vapor", corta: true, lleno: VAPOR },
    { malla: unir(rollo(FRENTE - 0.03, FRENTE + 0.03, R - 0.08, 72), rollo(FONDO - 0.03, FONDO + 0.03, R - 0.08, 72)), de: ACERO, corta: true },
    { malla: mover(torno(hogar, 48, true), { y: HOGAR.y }), de: ACERO, parte: "hogar", corta: true },
    { malla: mover(torno([...hogar].reverse().map(([x, r]) => [x, r - 0.035]), 48, true), { y: HOGAR.y }), de: pinta("#d9572a", 0.7), parte: "hogar", corta: true },
    { malla: mover(torno([[CAMARA.x0, 0.0001], [CAMARA.x0, CAMARA.r], [CAMARA.x1, CAMARA.r], [CAMARA.x1, 0.0001]], 48), { y: CAMARA.y }), de: ACERO, parte: "camara", corta: true, lleno: GAS.camara },
    { malla: unir(...enSegundo.map((t) => mover(rollo(t.x0, t.x1, 0.062, 14), t))), de: ACERO, parte: "tubos", corta: true, lleno: GAS.segundo },
    { malla: unir(...enTercero.map((t) => mover(rollo(t.x0, t.x1, 0.062, 14), t))), de: ACERO, parte: "tubos", corta: true, lleno: GAS.tercero },
    // Las cajas por donde los gases dan la vuelta
    { malla: caja([-2.2, 0.2, 0], [0.32, 1, 1.7], 0.02), de: ACERO, parte: "camara-frente", corta: true, lleno: GAS.frente },
    { malla: unir(caja([2.2, 0.52, 0], [0.32, 0.62, 1.5], 0.02), mover(parar(rollo(0.8, 2.2, 0.2, 28)), { x: 2.2 })), de: ACERO, parte: "chimenea", corta: true, lleno: GAS.salida },
    { malla: mover(parar(unir(torno([[1.2, 0.21], [1.2, 0.26], [2.42, 0.26], [2.42, 0.21], [1.2, 0.21]], 40), torno([[1.18, 0.26], [1.18, 0.36], [1.24, 0.36], [1.24, 0.26]], 40), torno([[2.02, 0.26], [2.02, 0.29], [2.06, 0.29], [2.06, 0.26]], 40))), { x: 2.2 }), de: TUBERIA, parte: "chimenea" },
    // La llama, en tres capas
    { malla: llama(2.35, 0.3, 5), de: pinta("#ff7a14"), parte: "llama", corta: true, lleno: lleno("#ff8a1a"), gira: 0.9, y: HOGAR.y },
    { malla: llama(1.75, 0.2, 4), de: pinta("#ffc21f"), parte: "llama", corta: true, lleno: lleno("#ffc83a"), gira: -1.3, y: HOGAR.y },
    { malla: llama(1.05, 0.1, 3), de: pinta("#fff3c0"), parte: "llama", lleno: lleno("#fff6d6"), gira: 1.7, y: HOGAR.y },
    // El quemador: soplador, motor y línea de gas
    { malla: mover(unir(torno([[-2.52, 0.0001], [-2.52, 0.4], [-2.44, 0.4], [-2.44, 0.0001]], 40), torno([[-3.02, 0.0001], [-3.02, 0.27], [-2.95, 0.33], [-2.62, 0.33], [-2.52, 0.24]], 40)), { y: HOGAR.y }), de: AMARILLO, parte: "quemador" },
    { malla: unir(mover(rollo(-3.34, -3.02, 0.17, 26), { y: HOGAR.y }), mover(repetir(9, (k) => cano(-3.3 + k * 0.03, -3.288 + k * 0.03, 0.185, 0.16, 0, 0, 26)), { y: HOGAR.y }), tubo([[-2.75, HOGAR.y - 0.3, 0], [-2.75, HOGAR.y - 0.62, 0], [-2.75, HOGAR.y - 0.72, -0.1], [-2.75, HOGAR.y - 0.72, -1.5]], 0.055, 12)), de: NEGRO, parte: "quemador" },
    // Arriba
    { malla: unir(seguridad(-1.0), seguridad(-0.55)), de: ROJO, parte: "seguridad" },
    { malla: valvula, de: TUBERIA, parte: "salida" },
    { malla: mover(volante(0.27, R + 1), { x: 0.42 }), de: AMARILLO, parte: "salida" },
    { malla: tubo([[0.42, R + 0.45, -0.4], [0.42, R + 0.45, -1.1], [0.42, R + 0.55, -1.24], [0.42, R + 1.12, -1.25]], 0.12, 18), de: BLANCO, parte: "salida" },
    { malla: unir(mover(parar(unir(rollo(R - 0.03, R + 0.1, 0.24, 30), rollo(R + 0.1, R + 0.15, 0.3, 30))), { x: 1.15 }), repetir(10, (k) => mover(parar(tornillo(R + 0.15, 0.25, (k / 10) * TAU, 1, 0.032)), { x: 1.15 }))), de: ACERO },
    // En el frente: manómetro y nivel
    { malla: unir(mover(rollo(-2.62, -2.52, 0.2, 40), { y: 0.92, z: -0.32 }), tubo([[-2.42, 0.92, -0.32], [-2.52, 0.92, -0.32]], 0.04, 10)), de: NEGRO, parte: "manometro" },
    { malla: mover(rollo(-2.63, -2.615, 0.172, 40), { y: 0.92, z: -0.32 }), de: BLANCO, parte: "manometro" },
    { malla: unir(tubo([[-2.64, 0.92, -0.32], [-2.64, 1.02, -0.24]], 0.014, 6), mover(rollo(-2.65, -2.63, 0.03, 14), { y: 0.92, z: -0.32 })), de: ROJO, parte: "manometro" },
    { malla: unir(...[0.18, 0.98].map((y) => tubo([[-2.4, y, -0.8], [-2.62, y, -0.8]], 0.035, 10)), caja([-2.62, 0.2, -0.8], [0.13, 0.12, 0.13], 0.02), caja([-2.62, 0.96, -0.8], [0.13, 0.12, 0.13], 0.02), caja([-2.56, 0.58, -0.8], [0.04, 0.7, 0.1], 0.01)), de: ACERO, parte: "nivel" },
    { malla: mover(parar(rollo(0.24, NIVEL, 0.045, 16)), { x: -2.62, z: -0.8 }), de: BLANCO, parte: "nivel", lleno: AGUA },
    { malla: mover(parar(rollo(NIVEL, 0.92, 0.045, 16)), { x: -2.62, z: -0.8 }), de: BLANCO, parte: "nivel", lleno: VAPOR },
    // Abajo
    { malla: unir(tubo([[0.75, -R + 0.02, 0], [0.75, -R - 0.2, 0], [0.75, -R - 0.27, 0.07], [0.75, -R - 0.27, 1.5]], 0.075, 14), mover(alFrente(unir(rollo(0.98, 1.04, 0.14, 24), rollo(1.36, 1.42, 0.14, 24))), { x: 0.75, y: -R - 0.27 }), bola(0.14, 0.75, -R - 0.27, 1.2), mover(parar(rollo(-R - 0.2, -R + 0.1, 0.028, 10)), { x: 0.75, z: 1.2 })), de: TUBERIA, parte: "purga" },
    { malla: mover(volante(0.17, -R + 0.1), { x: 0.75, z: 1.2 }), de: AMARILLO, parte: "purga" },
  ];
}

/* Por dónde van los gases, para que se vea el recorrido. */
type P2 = readonly [number, number];
const recorrido = (segundo: number, tercero: number): P2[] => [[-1.9, HOGAR.y], [1.2, HOGAR.y], [1.44, -0.44], [1.42, segundo - 0.04], [1.24, segundo], [-1.98, segundo], [-2.2, segundo + 0.1], [-2.2, tercero - 0.08], [-1.98, tercero], [2.02, tercero], [2.2, tercero + 0.16], [2.2, 2.6]];
const RUTAS = [recorrido(SEGUNDO[1], TERCERO[0]), recorrido(SEGUNDO[0], TERCERO[1])].map((r) => {
  const largos = r.slice(1).map((p, k) => Math.hypot(p[0] - r[k][0], p[1] - r[k][1]));
  return { r, largos, total: largos.reduce((a, b) => a + b, 0) };
});
const CHISPAS = 26;
const BURBUJAS = 40;

function enRuta({ r, largos, total }: (typeof RUTAS)[number], u: number): P2 {
  let falta = (((u % 1) + 1) % 1) * total;
  for (let k = 0; k < largos.length; k++) {
    if (falta <= largos[k]) {
      const t = falta / largos[k];
      return [r[k][0] + (r[k + 1][0] - r[k][0]) * t, r[k][1] + (r[k + 1][1] - r[k][1]) * t];
    }
    falta -= largos[k];
  }
  return r[r.length - 1];
}
const azar = (n: number) => {
  const v = Math.sin(n * 91.17) * 43758.5453;
  return v - Math.floor(v);
};

export async function abrirCaldera(lienzo: OffscreenCanvas): Promise<(e: EstadoCaldera) => void> {
  const cuerpos = construir();
  const chispa = cuerpos.length;
  const pintar = await abrirPintor(
    lienzo,
    [...cuerpos.map((c) => c.malla), bola(0.026, 0, 0, 0), bola(0.026, 0, 0, 0)],
    { bajo: [0.34, 0.24, 0.18], alto: [0.62, 0.6, 0.58], tapa: lleno("#8b95a1"), radio: 4.3 },
  );
  const quieto = lugar([0, 0, 0]);
  return ({ ancho, alto, nitidez, pose, abre, t, toca, late }) => {
    if (!ancho || !pose) return;
    const corte = abre > 0.002 ? (R + 0.1) * (1 - abre) : undefined;
    const trazos: Trazo[] = cuerpos.map((c, malla) => {
      const tocada = c.parte === toca;
      const [r, g, b] = c.lleno ?? ROSA;
      // Lo que ya tiene su color se aclara; lo demás se pone rosado.
      const enciende: Trazo["enciende"] = c.lleno
        ? tocada
          ? [r + (1 - r) * late * 0.62, g + (1 - g) * late * 0.62, b + (1 - b) * late * 0.62, 1]
          : [r, g, b, 1]
        : tocada
          ? [r, g, b, 0.35 + 0.6 * late]
          : undefined;
      return { malla, material: c.de, lugar: c.gira ? lugar([-1.98, c.y ?? 0, 0], "x", c.gira * t * TAU) : quieto, corta: c.corta, enciende };
    });
    if (abre > 0.6) {
      for (const [k, ruta] of RUTAS.entries()) {
        for (let i = 0; i < CHISPAS; i++) {
          const [x, y] = enRuta(ruta, i / CHISPAS + t * 0.05 + k * 0.013);
          // Dentro de la chimenea ya no se ven.
          if (y > 1.15) continue;
          trazos.push({ malla: chispa, material: BLANCO, lugar: lugar([x, y, 0.01]), enciende: [1, 0.95, 0.62, 1], sinSombra: true });
        }
      }
      for (let i = 0; i < BURBUJAS; i++) {
        const u = (azar(i) + t * (0.16 + 0.12 * azar(i + 40))) % 1;
        const x = -1.7 + 3.4 * azar(i + 80);
        const y = -0.16 + (NIVEL + 0.12) * u;
        // Detrás de los tubos cortados: se ven en el agua y no encima del gas.
        const p: P3 = [x + 0.03 * Math.sin(t * 3 + i), Math.min(y, NIVEL), -0.09];
        trazos.push({ malla: chispa + 1, material: BLANCO, lugar: lugar(p), enciende: [0.86, 0.94, 1, 1], sinSombra: true });
      }
    }
    pintar({ ancho, alto, nitidez, giro: girar(pose), proyeccion: proyeccion(pose, ancho, alto), corte }, trazos);
  };
}
