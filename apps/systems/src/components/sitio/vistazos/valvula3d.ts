import { girar, proyeccion, type Pose } from "../escenas/motor-camara";
import { abrirPintor, lugar, type Malla, type Material, type Trazo } from "../motor/pintor3d";

/**
 * Una válvula de compuerta que se arma, se corta por la mitad y se abre.
 *
 * Sale de la «Biblioteca de equipos industriales» de Voltac: solo esta pieza,
 * aligerada, en un archivo de 47 KB (cómo se hizo, en `Guides/Imagenes_del_sitio.md`).
 */
export interface DatosValvula {
  url: string;
}
export interface EstadoValvula {
  ancho: number;
  alto: number;
  nitidez: number;
  pose: Pose;
  /** 0 suelta, 1 armada. */
  arma: number;
  /** Cuánto está abierta: 0 cerrada, 1 abierta del todo. */
  abre: number;
  /** 0 entera, 1 cortada por la mitad. */
  corte: number;
  /** De 0 a 1: el empaque que le cambiaron. */
  empaque: number;
  /** De 0 a 1: la revisión se venció. */
  vencida: number;
}

/** Plantillas, nombres de piezas y dónde va cada una. */
interface Cabecera {
  plantillas: number[][];
  piezas: string[];
  acabados: string[];
  usos: number[][];
}

const ACABADOS: Record<string, Material> = {
  pintura: [0.69, 0.006, 0.052, 0.33, 0, 0],
  acero: [0.7, 0.72, 0.76, 0.27, 1, 0],
  pulido: [0.86, 0.87, 0.9, 0.16, 1, 0],
  bronce: [0.88, 0.58, 0.2, 0.3, 1, 0],
  tuerca: [0.6, 0.62, 0.66, 0.36, 1, 0],
  junta: [0.03, 0.03, 0.035, 0.8, 0, 0],
  empaque: [0.05, 0.05, 0.058, 0.62, 0, 0],
  volante: [0.98, 0.56, 0.018, 0.36, 0, 0],
};

/** De dónde llega cada pieza al armarse, y en qué momento. */
const LLEGA: Record<string, [number, number, number, number, number]> = {
  cuerpo: [0, 0, 0, 0, 0.3],
  "asiento-entrada": [-0.3, 1.2, 0, 0.08, 0.42],
  "asiento-salida": [0.3, 1.2, 0, 0.08, 0.42],
  "tubo-entrada": [-2.4, 0, 0, 0.05, 0.6],
  "tubo-salida": [2.4, 0, 0, 0.05, 0.6],
  cuna: [0, 2, 0, 0.16, 0.6],
  vastago: [0, 2, 0, 0.16, 0.6],
  "junta-bonete": [0, 2.2, 0, 0.24, 0.66],
  bonete: [0, 2.4, 0, 0.3, 0.72],
  "pernos-bonete": [0, 2.6, 0, 0.4, 0.8],
  empaque: [0, 2.8, 0, 0.42, 0.84],
  prensa: [0, 2.9, 0, 0.46, 0.88],
  yugo: [0, 3, 0, 0.5, 0.92],
  "tuerca-yugo": [0, 3.1, 0, 0.55, 0.96],
  volante: [0, 3.2, 0, 0.6, 1],
  "tuerca-volante": [0, 3.3, 0, 0.62, 1],
};
/** En un plano no se cortan ni los vástagos ni las tuercas: aquí tampoco. */
const ENTERAS = new Set(["vastago", "volante", "tuerca-volante", "tuerca-yugo"]);
const SUBEN = new Set(["vastago", "cuna"]);
const GIRAN = new Set(["volante", "tuerca-volante", "tuerca-yugo"]);
/** Lo que sube la cuña y las vueltas que da el volante para abrirla del todo. */
const CARRERA = 0.52;
const VUELTAS = 18;

const llegando = (t: number) => 1 - Math.pow(1 - t, 3);

async function traer(url: string): Promise<{ cab: Cabecera; datos: Uint8Array }> {
  const r = await fetch(url);
  if (!r.ok || !r.body) throw new Error(`No llegó ${url}`);
  const todo = new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  const largo = new DataView(todo.buffer).getUint32(0, true);
  return { cab: JSON.parse(new TextDecoder().decode(todo.subarray(4, 4 + largo))), datos: todo.subarray(4 + largo) };
}

/** Cada plantilla viene por columnas: x, y, z, normales e índices, como diferencias con la anterior. */
function abrirPlantillas({ plantillas }: Cabecera, datos: Uint8Array): Malla[] {
  let en = 0;
  const parejas = (n: number) => {
    const r = new Int32Array(n);
    for (let k = 0; k < n; k++) {
      const v = datos[en + k] | (datos[en + n + k] << 8);
      r[k] = (v >>> 1) ^ -(v & 1);
    }
    en += n * 2;
    return r;
  };
  return plantillas.map(([puntos, indices, x0, y0, z0, lado, pasos]) => {
    const p = new Float32Array(puntos * 3);
    const n = new Float32Array(puntos * 3);
    for (const [c, desde] of [x0, y0, z0].entries()) {
      let v = 0;
      parejas(puntos).forEach((d, k) => {
        v += d;
        p[k * 3 + c] = desde + (v / pasos) * lado;
      });
    }
    for (const c of [0, 1]) {
      let v = 0;
      for (let k = 0; k < puntos; k++) {
        v = (v + datos[en + k]) & 255;
        n[k * 3 + c] = ((v << 24) >> 24) / 127;
      }
      en += puntos;
    }
    for (let k = 0; k < puntos * 3; k += 3) {
      let [x, y] = [n[k], n[k + 1]];
      const z = 1 - Math.abs(x) - Math.abs(y);
      if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)];
      const l = Math.hypot(x, y, z) || 1;
      n.set([x / l, y / l, z / l], k);
    }
    const i = new Uint32Array(indices);
    let alto = 0;
    parejas(indices).forEach((d, k) => {
      i[k] = alto - d;
      if (d === 0) alto++;
    });
    return { p, n, i };
  });
}

/** Junta en una sola malla todo lo que es de la misma pieza y del mismo acabado. */
function juntar(cab: Cabecera, plantillas: Malla[]) {
  const grupos = new Map<string, number[][]>();
  for (const u of cab.usos) {
    const clave = `${u[1]}|${u[2]}`;
    grupos.set(clave, [...(grupos.get(clave) ?? []), u]);
  }
  return [...grupos].map(([clave, usos]) => {
    const [pieza, acabado] = clave.split("|").map(Number);
    const puntos = usos.reduce((s, u) => s + plantillas[u[0]].p.length, 0);
    const p = new Float32Array(puntos);
    const n = new Float32Array(puntos);
    const i = new Uint32Array(usos.reduce((s, u) => s + plantillas[u[0]].i.length, 0));
    let [ep, ei] = [0, 0];
    for (const [t, , , ...m] of usos) {
      const o = plantillas[t];
      for (let k = 0; k < o.p.length; k += 3) {
        for (let c = 0; c < 3; c++) {
          // Las plantillas ya vienen a escala: los giros van tal cual.
          p[ep + k + c] = m[c] * o.p[k] + m[3 + c] * o.p[k + 1] + m[6 + c] * o.p[k + 2] + m[9 + c];
          n[ep + k + c] = m[c] * o.n[k] + m[3 + c] * o.n[k + 1] + m[6 + c] * o.n[k + 2];
        }
      }
      for (let k = 0; k < o.i.length; k++) i[ei + k] = o.i[k] + ep / 3;
      ep += o.p.length;
      ei += o.i.length;
    }
    return { pieza: cab.piezas[pieza], acabado: cab.acabados[acabado], malla: { p, n, i } };
  });
}

export async function abrirValvula(lienzo: OffscreenCanvas, { url }: DatosValvula): Promise<(e: EstadoValvula) => void> {
  const { cab, datos } = await traer(url);
  const partes = juntar(cab, abrirPlantillas(cab, datos));
  const pintar = await abrirPintor(
    lienzo,
    partes.map((p) => p.malla),
    { bajo: [0.02, 0.022, 0.034], alto: [0.2, 0.22, 0.28], tapa: [0.98, 0.74, 0.77], radio: 2.6 },
  );
  return ({ ancho, alto, nitidez, pose, arma, abre, corte, empaque, vencida }) => {
    if (!ancho || !pose) return;
    pintar(
      { ancho, alto, nitidez, giro: girar(pose), proyeccion: proyeccion(pose, ancho, alto), corte: corte > 0.001 ? 0.78 * (1 - corte) : undefined },
      partes.map(({ pieza, acabado }, malla): Trazo => {
        const [x, y, z, desde, hasta] = LLEGA[pieza];
        const falta = 1 - llegando(Math.min(1, Math.max(0, (arma - desde) / (hasta - desde))));
        const sube = SUBEN.has(pieza) ? abre * CARRERA : 0;
        return {
          malla,
          material: ACABADOS[acabado],
          lugar: lugar([x * falta, y * falta + sube, z * falta], "y", GIRAN.has(pieza) ? abre * VUELTAS * Math.PI * 2 : 0),
          enciende: pieza === "empaque" ? [1, 0.6, 0.02, empaque] : acabado === "pintura" ? [1, 0.36, 0, vencida * 0.8] : undefined,
          corta: !ENTERAS.has(pieza),
        };
      }),
    );
  };
}
