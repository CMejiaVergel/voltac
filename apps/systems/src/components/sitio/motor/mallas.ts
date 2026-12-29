/**
 * Figuras hechas con cuentas para armar los modelos en 3D: no se baja ningún archivo.
 *
 * Todas se hacen alrededor o a lo largo del eje X; `parar` las pone de pie.
 */
export interface Malla {
  p: number[];
  n: number[];
  /** Qué tan metido está cada punto: 1 a la luz, 0 en el fondo de una ranura. */
  o: number[];
  i: number[];
}
export type P3 = [number, number, number];

export const TAU = Math.PI * 2;
const nueva = (): Malla => ({ p: [], n: [], o: [], i: [] });

export function unir(...ms: Malla[]): Malla {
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
export function mover(m: Malla, { x = 0, y = 0, z = 0, a = 0 }: { x?: number; y?: number; z?: number; a?: number }): Malla {
  const [s, c] = [Math.sin(a), Math.cos(a)];
  const r: Malla = { p: [], n: [], o: m.o, i: m.i };
  for (let k = 0; k < m.p.length; k += 3) {
    r.p.push(m.p[k] + x, m.p[k + 1] * c - m.p[k + 2] * s + y, m.p[k + 1] * s + m.p[k + 2] * c + z);
    r.n.push(m.n[k], m.n[k + 1] * c - m.n[k + 2] * s, m.n[k + 1] * s + m.n[k + 2] * c);
  }
  return r;
}

/** Cambia el eje de una pieza hecha a lo largo de X: queda parada, a lo largo de Y. */
export function parar(m: Malla): Malla {
  const r: Malla = { p: [], n: [], o: m.o, i: m.i };
  for (let k = 0; k < m.p.length; k += 3) {
    r.p.push(-m.p[k + 1], m.p[k], m.p[k + 2]);
    r.n.push(-m.n[k + 1], m.n[k], m.n[k + 2]);
  }
  return r;
}

/** Igual, pero queda mirando hacia quien ve: a lo largo de Z. */
export function alFrente(m: Malla): Malla {
  const r: Malla = { p: [], n: [], o: m.o, i: m.i };
  for (let k = 0; k < m.p.length; k += 3) {
    r.p.push(-m.p[k + 2], m.p[k + 1], m.p[k]);
    r.n.push(-m.n[k + 2], m.n[k + 1], m.n[k]);
  }
  return r;
}

/** Inclina una pieza alrededor de Y o de Z. Para X está `mover`. */
export function ladear(m: Malla, eje: "y" | "z", a: number): Malla {
  const [s, c] = [Math.sin(a), Math.cos(a)];
  const gira = (v: number[]) => {
    const r: number[] = [];
    for (let k = 0; k < v.length; k += 3) {
      const [x, y, z] = [v[k], v[k + 1], v[k + 2]];
      if (eje === "y") r.push(x * c + z * s, y, z * c - x * s);
      else r.push(x * c - y * s, x * s + y * c, z);
    }
    return r;
  };
  return { p: gira(m.p), n: gira(m.n), o: m.o, i: m.i };
}

/** Cilindro macizo, a lo largo de X. */
export const rollo = (x0: number, x1: number, r: number, lados = 40): Malla => torno([[x0, 0.0001], [x0, r], [x1, r], [x1, 0.0001]], lados);

/** Un color de la página («#0a57f5»), en la luz lineal con la que trabaja el pintor. */
export const lineal = (hex: string) => [1, 3, 5].map((k) => Math.pow(parseInt(hex.slice(k, k + 2), 16) / 255, 2.2)) as P3;

export const repetir = (n: number, f: (i: number) => Malla) => unir(...Array.from({ length: n }, (_, i) => f(i)));

/** Perfil [x, radio] torneado. Las esquinas quedan vivas, menos donde se pida suave. */
export function torno(perfil: [number, number][], lados = 64, suave = false, sombra = 1): Malla {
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
export function barra(seccion: [number, number][], x0: number, x1: number, { hueco = 0, sombra = () => 1, torcida = 0 }: { hueco?: number; sombra?: (r: number) => number; torcida?: number } = {}): Malla {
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
export function caja([cx, cy, cz]: P3, [sx, sy, sz]: P3, b = 0.03): Malla {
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
export function tubo(camino: P3[], radio: number, lados = 7, cerrado = false): Malla {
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

export const aro = (x: number, r: number, radio: number, lados = 56, seccion = 8) =>
  tubo(Array.from({ length: lados }, (_, k) => [x, r * Math.cos((k / lados) * TAU), r * Math.sin((k / lados) * TAU)] as P3), radio, seccion, true);

export function bola(r: number, x: number, y: number, z: number): Malla {
  const arco: [number, number][] = Array.from({ length: 9 }, (_, k) => [-r * Math.cos((k / 8) * Math.PI), Math.max(0.0001, r * Math.sin((k / 8) * Math.PI))]);
  return mover(torno(arco, 14, true), { x, y, z });
}

/** Cabeza hexagonal mirando hacia `s`. */
export function tornillo(x: number, r: number, a: number, s: 1 | -1, t = 0.085): Malla {
  const hex: [number, number][] = Array.from({ length: 6 }, (_, k) => [t * Math.cos((k / 6) * TAU), t * Math.sin((k / 6) * TAU)]);
  const cabeza = barra(hex, Math.min(0, s * 0.09), Math.max(0, s * 0.09));
  const arandela = torno([[Math.min(0, s * 0.02), t * 1.3], [Math.max(0, s * 0.02), t * 1.3], [s * 0.02, 0.001]], 20);
  return mover(unir(cabeza, arandela), { x, y: r * Math.cos(a), z: r * Math.sin(a) });
}

/** Aletas: la pared va y viene entre dos radios. */
export function aletas(cuantas: number, dentro: number, fuera: number, lleno: number): [number, number][] {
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

export const redondo = (r: number, n = 64): [number, number][] => Array.from({ length: n }, (_, k) => [r * Math.cos((k / n) * TAU), r * Math.sin((k / n) * TAU)]);
