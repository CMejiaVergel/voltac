#!/usr/bin/env node
/**
 * Dibuja los cielos del inicio y de «Agendar conversación» en imágenes
 * diminutas y las deja como variables de CSS.
 *
 *   node scripts/cielos-sitio.mjs
 *
 * Un degradado escrito en CSS obliga a la gráfica a preparar un dibujo aparte la
 * primera vez que lo ve. En equipos sencillos eso retrasaba la primera pantalla
 * entre medio segundo y uno. Una imagen de un píxel de ancho se ve igual y sale
 * de inmediato. Para cambiar un color se cambia aquí y se vuelve a correr.
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const SITIO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../apps/systems/src/components/sitio");

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mezcla = (a, b, t) => a + (b - a) * t;

/** Color de una línea de paradas `[color, posición, alfa]` en el punto `t`. */
function enLinea(paradas, t) {
  const i = Math.max(1, paradas.findIndex(([, p]) => p >= t));
  const [[c1, p1, a1 = 1], [c2, p2, a2 = 1]] = t > paradas.at(-1)[1] ? [paradas.at(-1), paradas.at(-1)] : [paradas[i - 1], paradas[i]];
  const k = p2 === p1 ? 1 : Math.min(1, Math.max(0, (t - p1) / (p2 - p1)));
  const [A, B] = [rgb(c1), rgb(c2)];
  return [...A.map((v, j) => mezcla(v, B[j], k)), 255 * mezcla(a1, a2, k)];
}

/**
 * Imagen de `ancho` × `alto` pintada punto por punto. `color(u, v)` recibe de 0 a 1.
 * Tiene que ser WebP sin pérdida: con una paleta reducida las sombras quedan con borde.
 */
async function imagen(ancho, alto, color) {
  const muestra = color(0.5, 0.5).length;
  const datos = Buffer.alloc(ancho * alto * muestra);
  for (let y = 0; y < alto; y++)
    for (let x = 0; x < ancho; x++)
      color((x + 0.5) / ancho, (y + 0.5) / alto).forEach((v, i) => (datos[(y * ancho + x) * muestra + i] = Math.round(v)));
  const archivo = await sharp(datos, { raw: { width: ancho, height: alto, channels: muestra } }).webp({ lossless: true, effort: 6 }).toBuffer();
  return `url("data:image/webp;base64,${archivo.toString("base64")}")`;
}

const opaco = (paradas) => (_, v) => enLinea(paradas, v).slice(0, 3);

function guardar(archivo, regla, variables) {
  const css = Object.entries(variables).map(([n, v]) => `  --${n}: ${v};`).join("\n");
  writeFileSync(path.join(SITIO, archivo), `/* Lo escribe scripts/cielos-sitio.mjs: para cambiar un color, se cambia allá. */\n\n${regla} {\n${css}\n}\n`);
  console.log(archivo, `${(css.length / 1024).toFixed(1)} KB`);
}

/* ── Inicio: 5:50 a. m. ───────────────────────────────────────────── */

const MADRUGADA = [["#12163a", 0], ["#3f3a63", 0.35], ["#b0575d", 0.68], ["#f2a06c", 1]];
const RESPLANDOR = { color: [255, 190, 120], fuerza: 0.95, x: 0.06, y: 0.92, ancho: 0.74, alto: 0.8 };
const NOCHE = "#12132b";

guardar("escenas/cielo.css", ".sitio .amanecer", {
  "cielo": await imagen(96, 128, (u, v) => {
    const r = RESPLANDOR;
    const luz = r.fuerza * Math.max(0, 1 - Math.hypot((u - r.x) / r.ancho, (v - r.y) / r.alto));
    return enLinea(MADRUGADA, v).slice(0, 3).map((c, i) => mezcla(c, r.color[i], luz));
  }),
  // Dónde pasa el titular de estar delante de la foto a estar detrás.
  "trenza": await imagen(256, 1, (u) => enLinea([["#000000", 0, 1], ["#000000", 39 / 45, 1], ["#000000", 1, 0]], u)),
  // Sombra bajo el texto en pantallas verticales.
  "velo": await imagen(1, 256, (_, v) => enLinea([[NOCHE, 0, 0], [NOCHE, 0.42, 0.86], [NOCHE, 0.78, 1], [NOCHE, 1, 1]], v)),
});

/* ── Agendar conversación: el sol sobre el mar ────────────────────── */

const MAR = { alto: 178, vacio: 6, luz: 4, paso: 17 };

guardar("contacto/cielo.css", ".sitio .alba", {
  "cielo-noche": await imagen(1, 512, opaco([["#12132b", 0], ["#1c1e4a", 0.34], ["#43355c", 0.56], ["#864658", 0.75]])),
  "cielo-dia": await imagen(1, 512, opaco([["#17275a", 0], ["#45406f", 0.34], ["#a85a68", 0.6], ["#ec7b58", 0.82], ["#ffb35c", 1]])),
  "cielo-mar": await imagen(1, 64, opaco([["#252552", 0], ["#12132b", 1]])),
  // Rayas de luz que se apagan hacia los lados y hacia abajo.
  "reflejo": await imagen(414, MAR.alto * 2, (u, v) => {
    const y = (v * MAR.alto) % MAR.paso;
    const raya = y >= MAR.vacio && y < MAR.vacio + MAR.luz ? 1 : 0;
    const lejos = Math.hypot((u - 0.5) / 0.5, v);
    return [...rgb("#ffd35e"), 255 * raya * (1 - Math.min(1, Math.max(0, (lejos - 0.18) / 0.78)))];
  }),
});
