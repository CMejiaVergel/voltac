import { girar, proyeccion, type Pose } from "../../escenas/motor-camara";
import { doblar, recorrer } from "../../motor/camino";
import { barra, bola, caja, lineal, mover, parar, repetir, rollo, TAU, torno, tubo, unir, type Malla, type P3 } from "../../motor/mallas";
import { abrirPintor, lugar, type Material, type Trazo } from "../../motor/pintor3d";
import { CORRIENTES } from "@/lib/articulo/datos";

/** Un parque inventado de cinco plantas, en miniatura, con lo que se pasan entre ellas. */
export type DatosParque = Record<string, never>;
export interface EstadoParque {
  ancho: number;
  alto: number;
  nitidez: number;
  pose: Pose;
  t: number;
  /** El sobrante escogido; vacío, todos. */
  cual: string;
}

const pinta = (hex: string, aspera = 0.55, metal = 0): Material => [...lineal(hex), aspera, metal, 0];
const PINTURA = {
  pasto: pinta("#8fc66f", 0.95),
  tierra: pinta("#d9c8a5", 0.95),
  calle: pinta("#d8d6cf", 0.9),
  raya: pinta("#ffffff", 0.9),
  blanco: pinta("#fbfaf5"),
  concreto: pinta("#d5d3cb", 0.8),
  gris: pinta("#8f98a3"),
  oscuro: pinta("#2a3140", 0.4),
  vidrio: pinta("#24406e", 0.12),
  acero: [0.66, 0.68, 0.71, 0.35, 0.9, 0] as Material,
  energia: pinta("#ffbe2e"),
  alimentos: pinta("#f2789f"),
  cemento: pinta("#7f8ea3"),
  tratamiento: pinta("#3b8bea"),
  abonos: pinta("#2f9a5d"),
  agua: pinta("#2f8fee", 0.08),
  rio: pinta("#58b0f3", 0.1),
  compost: pinta("#7a5230", 0.95),
  hoja: pinta("#4f9f57", 0.9),
  hoja2: pinta("#78b84f", 0.9),
  tronco: pinta("#8a6242", 0.9),
  rojo: pinta("#e3263f"),
};
type Pintura = keyof typeof PINTURA;

const bloque = (x: number, z: number, ancho: number, alto: number, fondo: number, y = 0, b = 0.018) => caja([x, y + alto / 2, z], [ancho, alto, fondo], b);
const poste = (x: number, z: number, r: number, y0: number, y1: number, lados = 28) => mover(parar(rollo(y0, y1, r, lados)), { x, z });
const parado = (x: number, z: number, perfil: [number, number][], lados = 32, suave = false) => mover(parar(torno(perfil, lados, suave)), { x, z });
const silo = (x: number, z: number, r: number, alto: number, y = 0) => parado(x, z, [[y, 0.0001], [y, r], [y + alto, r], [y + alto + r * 0.55, 0.03], [y + alto + r * 0.6, 0.0001]]);
/** Ventanas en fila sobre una pared que mira al frente o de lado. */
const ventanas = (x: number, z: number, n: number, paso: number, y: number, alto: number, deLado = false) =>
  repetir(n, (k) => {
    const c = (k - (n - 1) / 2) * paso;
    return deLado ? caja([x, y, z + c], [0.02, alto, paso * 0.6], 0.004) : caja([x + c, y, z], [paso * 0.6, alto, 0.02], 0.004);
  });
/** Un prisma acostado a lo largo de X con el corte que se le dé en (y, z). */
const techo = (corte: [number, number][], x0: number, x1: number, y: number, z: number) => {
  const cy = corte.reduce((s, c) => s + c[0], 0) / corte.length;
  const cz = corte.reduce((s, c) => s + c[1], 0) / corte.length;
  return mover(barra(corte.map(([a, b]) => [a - cy, b - cz]), x0, x1), { y: y + cy, z: z + cz });
};

/* Dónde queda cada planta. */
const EN = { energia: [-1.7, -1.55], cemento: [2.5, -1.55], alimentos: [0.55, 1.45], agua: [-3, 1.45], abonos: [3.5, 1.45] } as const;

const CAMINOS: Record<string, { camino: P3[]; como: "tubo" | "camion"; cuantos: number }> = {
  vapor: { camino: doblar([[-1.1, 0.4, -1], [-1.1, 0.4, 0.05], [0.2, 0.4, 0.05], [0.2, 0.4, 1]], 0.16), como: "tubo", cuantos: 9 },
  aguas: { camino: doblar([[-0.35, 0.13, 1.72], [-1.3, 0.13, 1.72], [-1.3, 0.13, 1.2], [-2.45, 0.13, 1.2]], 0.14), como: "tubo", cuantos: 8 },
  tratada: { camino: doblar([[-3.3, 0.13, 0.95], [-3.3, 0.13, -0.15], [-2.35, 0.13, -0.15], [-2.35, 0.13, -1]], 0.14), como: "tubo", cuantos: 9 },
  ceniza: { camino: doblar([[-1.6, 0.03, -0.36], [2.55, 0.03, -0.36], [2.55, 0.03, -1]], 0.3, 10), como: "camion", cuantos: 4 },
  residuo: { camino: doblar([[1, 0.03, 0.5], [3.45, 0.03, 0.5], [3.45, 0.03, 1]], 0.3, 10), como: "camion", cuantos: 3 },
};

function construir(): { malla: Malla; de: Material }[] {
  const g = new Map<Pintura, Malla[]>();
  const pon = (de: Pintura, ...m: Malla[]) => g.set(de, [...(g.get(de) ?? []), ...m]);

  // El suelo, el río y las calles
  pon("tierra", caja([0, -0.17, 0], [9.5, 0.2, 5.9], 0.03));
  pon("pasto", caja([0.3, -0.04, 0], [8.9, 0.1, 5.9], 0.03));
  pon("rio", caja([-4.45, -0.055, 0], [0.62, 0.06, 5.88], 0.01));
  pon("calle", bloque(0.3, -0.36, 8.9, 0.02, 0.46, 0.005, 0.004), bloque(0.3, 0.5, 8.9, 0.02, 0.4, 0.005, 0.004), bloque(-0.62, 0, 0.36, 0.02, 5.88, 0.004, 0.004), bloque(2.02, 0, 0.36, 0.02, 5.88, 0.004, 0.004));
  pon("raya", repetir(18, (k) => bloque(-3.9 + k * 0.5, -0.36, 0.2, 0.004, 0.025, 0.026, 0.001)), repetir(18, (k) => bloque(-3.9 + k * 0.5, 0.5, 0.2, 0.004, 0.025, 0.026, 0.001)));
  pon("concreto", bloque(-2.2, -1.75, 2.9, 0.03, 1.9, 0.01), bloque(2.6, -1.75, 2.9, 0.03, 1.9, 0.01), bloque(0.65, 1.75, 2.1, 0.03, 1.8, 0.01), bloque(-2.6, 1.75, 2.9, 0.03, 1.8, 0.01), bloque(3.45, 1.75, 2.2, 0.03, 1.8, 0.01));

  // Central de energía: nave de turbina, caldera, chimenea y dos torres de enfriamiento
  {
    const [x, z] = EN.energia;
    pon("blanco", bloque(x + 0.1, z + 0.2, 1.25, 0.56, 0.72), bloque(x + 0.05, z - 0.55, 0.62, 1.15, 0.6));
    pon("energia", bloque(x + 0.1, z + 0.2, 1.29, 0.09, 0.76, 0.52), bloque(x + 0.05, z - 0.55, 0.66, 0.1, 0.64, 1.1), bloque(x + 0.05, z - 0.55, 0.64, 0.08, 0.62, 0.62));
    pon("vidrio", ventanas(x + 0.1, z + 0.565, 7, 0.16, 0.3, 0.18), ventanas(x + 0.73, z + 0.2, 3, 0.2, 0.3, 0.18, true));
    pon("concreto", poste(x + 0.62, z - 0.62, 0.085, 0, 2.05, 24));
    pon("rojo", poste(x + 0.62, z - 0.62, 0.09, 1.86, 2.0, 24), poste(x + 0.62, z - 0.62, 0.09, 1.5, 1.64, 24));
    const torre = (tx: number, tz: number, s: number) => parado(tx, tz, [...Array.from({ length: 15 }, (_, k) => [k * 0.075 * s, (0.26 + 0.17 * Math.pow((k - 10) / 10, 2)) * s] as [number, number]), ...Array.from({ length: 4 }, (_, k) => [(1.05 - k * 0.12) * s, (0.26 + 0.17 * Math.pow((4 - k * 1.6) / 10, 2) - 0.025) * s] as [number, number])], 40, true);
    pon("blanco", torre(x - 0.95, z - 0.4, 1.15), torre(x - 1.55, z + 0.32, 0.95));
    // Torres de alta tensión que se van del parque
    for (const tx of [-3.75, -2.3]) {
      const alto = 1;
      pon("acero", ...[-1, 1].flatMap((a) => [-1, 1].map((b) => tubo([[tx + a * 0.09, 0, -2.72 + b * 0.09], [tx, alto, -2.72]], 0.011, 5))), ...[0.72, 0.88].map((h) => tubo([[tx, h, -2.95], [tx, h, -2.5]], 0.012, 5)));
    }
    pon("oscuro", ...[-2.95, -2.5].map((lz) => tubo([[-4.7, 0.76, lz], [-3.75, 0.72, lz], [-3.02, 0.62, lz], [-2.3, 0.72, lz], [-1.95, 0.55, lz * 0.92]], 0.006, 4)));
  }

  // Cementera: torre de precalentamiento, horno que gira, domo y silos
  {
    const [x, z] = EN.cemento;
    pon("concreto", ...[0.5, 0.95, 1.4, 1.85].map((y) => bloque(x - 0.75, z - 0.5, 0.62, 0.05, 0.62, y)), ...[-1, 1].flatMap((a) => [-1, 1].map((b) => poste(x - 0.75 + a * 0.27, z - 0.5 + b * 0.27, 0.03, 0, 1.9, 8))));
    pon("cemento", ...[0.62, 1.07, 1.52].flatMap((y, k) => [parado(x - 0.75 + (k % 2 ? 0.1 : -0.1), z - 0.5, [[y - 0.1, 0.03], [y + 0.08, 0.15], [y + 0.28, 0.15], [y + 0.3, 0.0001]], 20)]));
    pon("cemento", silo(x + 0.6, z - 0.72, 0.21, 0.95), silo(x + 1.05, z - 0.72, 0.21, 0.95), silo(x + 0.82, z - 0.32, 0.21, 0.95));
    pon("blanco", parado(x + 0.02, z - 0.72, [[0, 0.36], ...Array.from({ length: 10 }, (_, k) => [0.1 + 0.3 * Math.sin((k / 9) * (Math.PI / 2)), Math.max(0.0001, 0.36 * Math.cos((k / 9) * (Math.PI / 2)))] as [number, number])], 32, true));
    pon("concreto", bloque(x - 0.25, z + 0.3, 0.12, 0.34, 0.3), bloque(x + 0.4, z + 0.3, 0.12, 0.26, 0.3));
    pon("blanco", bloque(x + 1, z + 0.32, 0.5, 0.46, 0.5));
    pon("cemento", bloque(x + 1, z + 0.32, 0.54, 0.06, 0.54, 0.44));
    pon("vidrio", ventanas(x + 1, z + 0.575, 3, 0.15, 0.27, 0.13));
  }

  // Planta de alimentos: nave con techo en dientes de sierra, silos y muelles
  {
    const [x, z] = EN.alimentos;
    pon("blanco", bloque(x - 0.05, z + 0.3, 1.5, 0.5, 1));
    pon("alimentos", ...[0, 1, 2, 3].map((k) => techo([[0, 0], [0, 0.25], [0.2, 0.02]], x - 0.8, x + 0.7, 0.5, z - 0.2 + k * 0.25)), bloque(x - 0.05, z + 0.3, 1.52, 0.07, 1.02, 0.4));
    pon("vidrio", ventanas(x - 0.05, z + 0.805, 8, 0.17, 0.27, 0.13));
    pon("acero", silo(x + 0.88, z - 0.05, 0.13, 0.75), silo(x + 0.88, z + 0.28, 0.13, 0.75), silo(x + 0.88, z + 0.61, 0.13, 0.75));
    pon("oscuro", repetir(3, (k) => caja([x + 0.25 + k * 0.2, 0.16, z - 0.205], [0.14, 0.24, 0.02], 0.004)));
    pon("alimentos", poste(x - 0.55, z + 0.62, 0.05, 0.5, 1.05, 16));
  }

  // Tratamiento de agua: dos tanques redondos, uno rectangular y su caseta
  {
    const [x, z] = EN.agua;
    for (const [tx, tz, r] of [[x + 0.1, z + 0.02, 0.5], [x + 1.12, z + 0.62, 0.42]]) {
      pon("concreto", parado(tx, tz, [[0, r], [0.2, r], [0.2, r - 0.05], [0.13, r - 0.05]], 44));
      pon("agua", parado(tx, tz, [[0.15, r - 0.045], [0.15, 0.0001]], 44));
    }
    pon("concreto", bloque(x - 0.15, z + 0.98, 1.1, 0.18, 0.52));
    pon("agua", bloque(x - 0.42, z + 0.98, 0.46, 0.01, 0.42, 0.18, 0.002), bloque(x + 0.12, z + 0.98, 0.46, 0.01, 0.42, 0.18, 0.002));
    pon("blanco", bloque(x + 1.15, z - 0.18, 0.46, 0.34, 0.34));
    pon("tratamiento", bloque(x + 1.15, z - 0.18, 0.5, 0.06, 0.38, 0.32));
    pon("vidrio", ventanas(x + 1.15, z + 0.0, 3, 0.13, 0.19, 0.1));
  }

  // Planta de abonos: dos naves de arco, pilas y una era sembrada
  {
    const [x, z] = EN.abonos;
    const arco: [number, number][] = [...Array.from({ length: 15 }, (_, k) => [0.36 * Math.sin((k / 14) * Math.PI), -0.36 * Math.cos((k / 14) * Math.PI)] as [number, number])].reverse();
    pon("abonos", ...[0, 0.78].map((d) => techo(arco, x - 0.85, x + 0.15, 0, z - 0.02 + d)));
    pon("blanco", ...[0, 0.78].map((d) => caja([x + 0.155, 0.13, z - 0.02 + d], [0.02, 0.26, 0.3], 0.004)));
    pon("compost", ...[[0.45, -0.12, 0.2], [0.8, 0.02, 0.24], [0.5, 0.22, 0.17]].map(([dx, dz, r]) => parado(x + dx, z + dz, [[0.02, r], [r * 0.85, 0.02], [r * 0.87, 0.0001]], 18)));
    pon("compost", bloque(x + 0.63, z + 0.82, 0.86, 0.03, 0.72, 0.03));
    pon("hoja2", repetir(5, (f) => repetir(8, (k) => bola(0.045, x + 0.27 + k * 0.103, 0.09, z + 0.54 + f * 0.14))));
  }

  // Árboles
  const arboles: [number, number, number][] = [
    [-4, -0.72, 1], [-3.85, -2.2, 0.9], [-0.42, -2.62, 1.1], [0.02, -2.2, 0.9], [0.35, -2.7, 1.2], [0.6, -1.1, 0.95], [0.12, -0.85, 0.75], [4.35, -2.6, 1.1], [4.45, -0.75, 0.9], [-0.95, 2.6, 1], [-1.02, 1, 0.8], [1.72, 2.68, 0.9], [2.32, 2.62, 1.1], [2.3, 0.86, 0.8], [4.5, 0.86, 0.85], [-4.02, 2.6, 1], [-3.98, 0.86, 0.8], [1.25, -2.62, 0.95], [-1, -2.72, 0.8], [1.62, 0.86, 0.7],
  ];
  arboles.forEach(([x, z, s], k) => {
    pon("tronco", poste(x, z, 0.022 * s, 0, 0.16 * s, 7));
    if (k % 3) pon("hoja", parado(x, z, [[0.1 * s, 0.0001], [0.1 * s, 0.14 * s], [0.5 * s, 0.0001]], 9));
    else pon("hoja2", bola(0.16 * s, x, 0.27 * s, z));
  });
  // Soportes de la tubería de vapor
  pon("gris", ...[[-1.1, -0.75], [-1.1, 0], [-0.4, 0.05], [0.2, 0.2], [0.2, 0.75]].map(([x, z]) => poste(x, z, 0.02, 0, 0.36, 8)));

  return [...g].map(([de, ms]) => ({ malla: unir(...ms), de: PINTURA[de] }));
}

/** El horno de la cementera, acostado: gira. */
const horno = () => unir(rollo(-0.82, 0.72, 0.115, 26), ...[-0.5, 0.05, 0.5].map((x) => torno([[x - 0.035, 0.115], [x - 0.035, 0.145], [x + 0.035, 0.145], [x + 0.035, 0.115]], 26)), repetir(8, (k) => caja([-0.2, 0.118 * Math.cos((k / 8) * TAU), 0.118 * Math.sin((k / 8) * TAU)], [0.1, 0.02, 0.02], 0.004)));
/** El puente que barre un tanque, con un extremo en el centro. */
const puente = (r: number) => unir(caja([r / 2, 0.24, 0], [r, 0.025, 0.05], 0.004), caja([0, 0.2, 0], [0.07, 0.12, 0.07], 0.01));
const camion = () => ({ caja: caja([-0.055, 0.125, 0], [0.24, 0.13, 0.14], 0.012), cabina: unir(caja([0.115, 0.105, 0], [0.085, 0.11, 0.13], 0.014)), ruedas: unir(...[-0.12, 0.1].flatMap((x) => [-0.066, 0.066].map((z) => { const r = rollo(-0.016, 0.016, 0.036, 12); const m: Malla = { ...r, p: [], n: [] }; for (let k = 0; k < r.p.length; k += 3) { m.p.push(-r.p[k + 2] + x, r.p[k + 1] + 0.036, r.p[k] + z); m.n.push(-r.n[k + 2], r.n[k + 1], r.n[k]); } return m; }))) });

const APAGADO = pinta("#c9d3cf", 0.8);

export async function abrirParque(lienzo: OffscreenCanvas): Promise<(e: EstadoParque) => void> {
  const quietas = construir();
  const corrientes = CORRIENTES.map((c) => {
    const { camino, como, cuantos } = CAMINOS[c.clave];
    return { ...c, como, cuantos, va: recorrer(camino), color: pinta(c.color, 0.35), malla: como === "tubo" ? tubo(camino, 0.052, 12) : null };
  });
  const c = camion();
  const nube = [0.17, 0.13, 0.09, 0.05];
  const sueltas = { horno: horno(), puenteA: puente(0.44), puenteB: puente(0.36), pulso: bola(0.088, 0, 0, 0), caja: c.caja, cabina: c.cabina, ruedas: c.ruedas };
  const mallas: Malla[] = [...quietas.map((q) => q.malla)];
  const agrega = (m: Malla) => mallas.push(m) - 1;
  const n = Object.fromEntries(Object.entries(sueltas).map(([k, m]) => [k, agrega(m)])) as Record<keyof typeof sueltas, number>;
  const tubos = corrientes.map((x) => (x.malla ? agrega(x.malla) : -1));
  const nubes = nube.map((r) => agrega(bola(r, 0, 0, 0)));

  const pintar = await abrirPintor(lienzo, mallas, { bajo: [0.2, 0.22, 0.24], alto: [0.34, 0.38, 0.44], radio: 5.7 });
  const quieto = lugar([0, 0, 0]);
  const [ex, ez] = EN.energia;
  const [cx, cz] = EN.cemento;
  const [ax, az] = EN.agua;

  return ({ ancho, alto, nitidez, pose, t, cual }) => {
    if (!ancho || !pose) return;
    const trazos: Trazo[] = quietas.map((q, malla) => ({ malla, material: q.de, lugar: quieto }));
    const pon = (malla: number, material: Material, donde: Float32Array, sinSombra = false) => trazos.push({ malla, material, lugar: donde, sinSombra });
    pon(n.horno, PINTURA.cemento, lugar([cx, 0.42, cz + 0.3], "x", t * 0.9));
    pon(n.puenteA, PINTURA.acero, lugar([ax + 0.1, 0, az + 0.02], "y", t * 0.35));
    pon(n.puenteB, PINTURA.acero, lugar([ax + 1.12, 0, az + 0.62], "y", -t * 0.42));
    // Vapor que sale de las torres de enfriamiento: sube y se deshace
    for (const [tx, tz, y, paso] of [[ex - 0.95, ez - 0.4, 1.2, 0], [ex - 1.55, ez + 0.32, 1, 0.4]]) {
      for (let k = 0; k < 7; k++) {
        const u = (k / 7 + t * 0.13 + paso) % 1;
        pon(nubes[Math.min(3, Math.floor(u * 4.2))], PINTURA.blanco, lugar([tx + u * u * 0.6 + 0.06 * Math.sin(k * 2.1), y + u * 0.95, tz + 0.06 * Math.cos(k * 1.7)]), true);
      }
    }
    corrientes.forEach((x, k) => {
      const viva = !cual || cual === x.clave;
      const material = viva ? x.color : APAGADO;
      if (tubos[k] >= 0) pon(tubos[k], material, quieto);
      if (!viva) return;
      for (let i = 0; i < x.cuantos; i++) {
        const u = (i / x.cuantos + (t * 0.42) / x.va.largo) % 1;
        const { p, giro } = x.va.en(u);
        if (x.como === "tubo") pon(n.pulso, x.color, lugar(p), true);
        else for (const [parte, de] of [[n.caja, x.color], [n.cabina, PINTURA.blanco], [n.ruedas, PINTURA.oscuro]] as const) pon(parte, de, lugar(p, "y", giro));
      }
    });
    pintar({ ancho, alto, nitidez, giro: girar(pose), proyeccion: proyeccion(pose, ancho, alto) }, trazos);
  };
}
