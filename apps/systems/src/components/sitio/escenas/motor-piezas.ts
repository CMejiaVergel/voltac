import type { Pieza } from "./motor-camara";

/**
 * Las piezas de un motor eléctrico, hechas con cuentas: no se baja ningún modelo.
 *
 * Todo gira alrededor del eje X. La carcasa mide 1 de radio y va de −1.15 a 1.15.
 */
export interface Malla {
  p: number[];
  n: number[];
  /** Qué tan metido está cada punto: 1 a la luz, 0 en el fondo de una ranura. */
  o: number[];
  i: number[];
}
type P3 = [number, number, number];

const TAU = Math.PI * 2;
const nueva = (): Malla => ({ p: [], n: [], o: [], i: [] });

function unir(...ms: Malla[]): Malla {
  const r = nueva();
  for (const m of ms) {
    const base = r.p.length / 3;
    for (const v of m.p) r.p.push(v);
    for (const v of m.n) r.n.push(v);
    for (const v of m.o) r.o.push(v);
    for (const v of m.i) r.i.push(v + base);
  }
  return r;
}

/** Gira alrededor del eje X y después corre. */
function mover(m: Malla, { x = 0, y = 0, z = 0, a = 0 }: { x?: number; y?: number; z?: number; a?: number }): Malla {
  const [s, c] = [Math.sin(a), Math.cos(a)];
  const r: Malla = { p: [], n: [], o: m.o, i: m.i };
  for (let k = 0; k < m.p.length; k += 3) {
    r.p.push(m.p[k] + x, m.p[k + 1] * c - m.p[k + 2] * s + y, m.p[k + 1] * s + m.p[k + 2] * c + z);
    r.n.push(m.n[k], m.n[k + 1] * c - m.n[k + 2] * s, m.n[k + 1] * s + m.n[k + 2] * c);
  }
  return r;
}

/** Cambia el eje de una pieza hecha a lo largo de X: queda parada, a lo largo de Y. */
function parar(m: Malla): Malla {
  const r: Malla = { p: [], n: [], o: m.o, i: m.i };
  for (let k = 0; k < m.p.length; k += 3) {
    r.p.push(-m.p[k + 1], m.p[k], m.p[k + 2]);
    r.n.push(-m.n[k + 1], m.n[k], m.n[k + 2]);
  }
  return r;
}

const repetir = (n: number, f: (i: number) => Malla) => unir(...Array.from({ length: n }, (_, i) => f(i)));

/** Perfil [x, radio] torneado. Las esquinas quedan vivas, menos donde se pida suave. */
function torno(perfil: [number, number][], lados = 64, suave = false, sombra = 1): Malla {
  const m = nueva();
  const normales = perfil.slice(1).map(([x, r], k) => {
    const [x0, r0] = perfil[k];
    const l = Math.hypot(x - x0, r - r0) || 1;
    return [-(r - r0) / l, (x - x0) / l];
  });
  normales.forEach((_, k) => {
    const base = m.p.length / 3;
    for (const [e, [x, r]] of [perfil[k], perfil[k + 1]].entries()) {
      const vecina = suave ? normales[k + (e ? 1 : -1)] : undefined;
      let [nx, nr] = normales[k];
      if (vecina) {
        nx += vecina[0];
        nr += vecina[1];
        const l = Math.hypot(nx, nr) || 1;
        nx /= l;
        nr /= l;
      }
      for (let j = 0; j <= lados; j++) {
        const a = (j / lados) * TAU;
        m.p.push(x, r * Math.cos(a), r * Math.sin(a));
        m.n.push(nx, nr * Math.cos(a), nr * Math.sin(a));
        m.o.push(sombra);
      }
    }
    for (let j = 0; j < lados; j++) {
      const a = base + j;
      const b = a + lados + 1;
      m.i.push(a, a + 1, b, b, a + 1, b + 1);
    }
  });
  return m;
}

/** Una sección en (y, z) estirada a lo largo del eje, con hueco redondo si se pide. */
function barra(seccion: [number, number][], x0: number, x1: number, { hueco = 0, sombra = () => 1, torcida = 0 }: { hueco?: number; sombra?: (r: number) => number; torcida?: number } = {}): Malla {
  const m = nueva();
  const n = seccion.length;
  const giro = (y: number, z: number, a: number): [number, number] => [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
  for (let j = 0; j < n; j++) {
    const [y0, z0] = seccion[j];
    const [y1, z1] = seccion[(j + 1) % n];
    const l = Math.hypot(y1 - y0, z1 - z0) || 1;
    const base = m.p.length / 3;
    for (const [x, a] of [[x0, 0], [x1, torcida]] as const) {
      for (const [y, z] of [[y0, z0], [y1, z1]]) {
        const [py, pz] = giro(y, z, a);
        const [ny, nz] = giro((z1 - z0) / l, -(y1 - y0) / l, a);
        m.p.push(x, py, pz);
        m.n.push(0, ny, nz);
        m.o.push(sombra(Math.hypot(y, z)));
      }
    }
    m.i.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
  }
  // Las dos caras
  for (const [x, s, a] of [[x0, -1, 0], [x1, 1, torcida]] as const) {
    const base = m.p.length / 3;
    for (const [y, z] of seccion) {
      const [py, pz] = giro(y, z, a);
      const r = Math.hypot(y, z) || 1;
      m.p.push(x, py, pz, x, hueco ? (py * hueco) / r : 0, hueco ? (pz * hueco) / r : 0);
      m.n.push(s, 0, 0, s, 0, 0);
      m.o.push(sombra(r), 0.85);
    }
    for (let j = 0; j < n; j++) {
      const a0 = base + j * 2;
      const b0 = base + ((j + 1) % n) * 2;
      m.i.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1);
    }
  }
  return m;
}

/** Caja con los filos matados. */
function caja([cx, cy, cz]: P3, [sx, sy, sz]: P3, b = 0.03): Malla {
  const m = nueva();
  const h = [sx / 2, sy / 2, sz / 2];
  const cara = (puntos: P3[], normal: P3) => {
    const base = m.p.length / 3;
    const l = Math.hypot(...normal);
    for (const q of puntos) {
      m.p.push(q[0] + cx, q[1] + cy, q[2] + cz);
      m.n.push(normal[0] / l, normal[1] / l, normal[2] / l);
      m.o.push(1);
    }
    for (let k = 2; k < puntos.length; k++) m.i.push(base, base + k - 1, base + k);
  };
  const punto = (s: P3, quien: number): P3 => [0, 1, 2].map((e) => s[e] * (h[e] - (e === quien ? 0 : b))) as P3;
  for (let e = 0; e < 3; e++) {
    const [u, v] = [(e + 1) % 3, (e + 2) % 3];
    for (const s of [-1, 1]) {
      const esquina = (a: number, c: number) => {
        const q: P3 = [0, 0, 0];
        q[e] = s;
        q[u] = a;
        q[v] = c;
        return q;
      };
      const normal: P3 = [0, 0, 0];
      normal[e] = s;
      cara([esquina(-1, -1), esquina(1, -1), esquina(1, 1), esquina(-1, 1)].map((q) => punto(q, e)), normal);
      // El filo que comparte con la cara de al lado
      for (const t of [-1, 1]) {
        const a: P3 = [0, 0, 0];
        a[e] = s;
        a[u] = t;
        const [q0, q1] = [-1, 1].map((w) => {
          const q: P3 = [...a];
          q[v] = w;
          return q;
        });
        cara([punto(q0, e), punto(q1, e), punto(q1, u), punto(q0, u)], a);
      }
    }
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) cara([0, 1, 2].map((e) => punto([x, y, z], e)), [x, y, z]);
  return m;
}

/** Un tubo que sigue un camino. */
function tubo(camino: P3[], radio: number, lados = 7, cerrado = false): Malla {
  const m = nueva();
  const n = camino.length;
  const resta = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cruz = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unidad = (a: P3): P3 => {
    const l = Math.hypot(...a) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  };
  let lado: P3 = [0, 0, 0];
  for (let k = 0; k < n; k++) {
    const antes = camino[cerrado ? (k - 1 + n) % n : Math.max(0, k - 1)];
    const luego = camino[cerrado ? (k + 1) % n : Math.min(n - 1, k + 1)];
    const t = unidad(resta(luego, antes));
    // El marco se arrastra de un punto al siguiente para que el tubo no se retuerza.
    lado = k ? unidad(cruz(cruz(t, lado), t)) : unidad(cruz(t, Math.abs(t[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]));
    const otro = cruz(t, lado);
    for (let j = 0; j <= lados; j++) {
      const a = (j / lados) * TAU;
      const d: P3 = [0, 1, 2].map((e) => lado[e] * Math.cos(a) + otro[e] * Math.sin(a)) as P3;
      m.p.push(camino[k][0] + d[0] * radio, camino[k][1] + d[1] * radio, camino[k][2] + d[2] * radio);
      m.n.push(...d);
      m.o.push(1);
    }
  }
  const vueltas = cerrado ? n : n - 1;
  for (let k = 0; k < vueltas; k++) {
    for (let j = 0; j < lados; j++) {
      const a = k * (lados + 1) + j;
      const b = ((k + 1) % n) * (lados + 1) + j;
      m.i.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  return m;
}

const aro = (x: number, r: number, radio: number, lados = 56, seccion = 8) =>
  tubo(Array.from({ length: lados }, (_, k) => [x, r * Math.cos((k / lados) * TAU), r * Math.sin((k / lados) * TAU)] as P3), radio, seccion, true);

function bola(r: number, x: number, y: number, z: number): Malla {
  const arco: [number, number][] = Array.from({ length: 9 }, (_, k) => [-r * Math.cos((k / 8) * Math.PI), Math.max(0.0001, r * Math.sin((k / 8) * Math.PI))]);
  return mover(torno(arco, 14, true), { x, y, z });
}

/** Cabeza hexagonal mirando hacia `s`. */
function tornillo(x: number, r: number, a: number, s: 1 | -1, t = 0.085): Malla {
  const hex: [number, number][] = Array.from({ length: 6 }, (_, k) => [t * Math.cos((k / 6) * TAU), t * Math.sin((k / 6) * TAU)]);
  const cabeza = barra(hex, Math.min(0, s * 0.09), Math.max(0, s * 0.09));
  const arandela = torno([[Math.min(0, s * 0.02), t * 1.3], [Math.max(0, s * 0.02), t * 1.3], [s * 0.02, 0.001]], 20);
  return mover(unir(cabeza, arandela), { x, y: r * Math.cos(a), z: r * Math.sin(a) });
}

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

/** Aletas: la pared va y viene entre dos radios. */
function aletas(cuantas: number, dentro: number, fuera: number, lleno: number): [number, number][] {
  const s: [number, number][] = [];
  for (let k = 0; k < cuantas; k++) {
    const paso = TAU / cuantas;
    const a = k * paso;
    const f = lleno * paso;
    for (const [r, b] of [[dentro, 0], [dentro, (paso - f) / 2], [fuera, (paso - f) / 2 + f * 0.12], [fuera, (paso + f) / 2 - f * 0.12], [dentro, (paso + f) / 2]] as const) {
      s.push([r * Math.cos(a + b), r * Math.sin(a + b)]);
    }
  }
  return s;
}

const redondo = (r: number, n = 64): [number, number][] => Array.from({ length: n }, (_, k) => [r * Math.cos((k / n) * TAU), r * Math.sin((k / n) * TAU)]);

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
