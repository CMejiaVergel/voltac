#!/usr/bin/env node
/**
 * Cambia una foto del sitio público de Voltac Systems.
 *
 *   node scripts/foto-sitio.mjs                            lista los espacios y sus medidas
 *   node scripts/foto-sitio.mjs obra foto.jpg              recorta, reduce y guarda
 *   node scripts/foto-sitio.mjs obra foto.jpg  0.3 0.5     centra el recorte en ese punto (0 a 1)
 *
 * Opciones: --salida <carpeta> para ensayar sin tocar el sitio; --medida cuando
 * ya se rehicieron los mapas de una escena que los necesita.
 *
 * Qué debe mostrar cada foto está en Guides/Imagenes_del_sitio.md. Al guardar
 * se borran los datos ocultos del archivo: lugar, fecha y equipo.
 */
import { existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

// Node avisa que imagenes.ts no declara su tipo de módulo; aquí no importa.
process.removeAllListeners("warning");

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLICO = path.join(RAIZ, "apps/systems/public");
const { FOTOS, puerta } = await import("../apps/systems/src/content/imagenes.ts");

/** Escenas que se mueven con mapas medidos sobre la foto: hay que rehacerlos. */
const MEDIDAS = {
  losa: "posición de las personas y dibujo sobre el piso",
  tubo: "máscara y recorrido del tubo principal",
  muro: "posición y conteo de los contenedores azules",
};
const SIN_FONDO = new Set(["carpeta", "inspeccion", "tableta"]);

/** La portada usa, además, un recorte vertical de estas fotos para el celular. */
const ALTAS = new Set(["bodega", "taller", "obra", "tubo"]);
const ALTA = [1100, 1527];

const espacios = { ...FOTOS };
for (const f of readdirSync(path.join(PUBLICO, "sitio/puertas"))) {
  const clave = f.match(/^(.+)-860\.webp$/)?.[1];
  if (clave) espacios[`puerta-${clave}`] = puerta(clave);
}

const valores = process.argv.slice(2);
const opcion = (nombre, conValor) => {
  const i = valores.indexOf(nombre);
  if (i < 0) return undefined;
  return valores.splice(i, conValor ? 2 : 1).at(-1);
};
const salida = opcion("--salida", true) ?? PUBLICO;
const medida = Boolean(opcion("--medida"));
const [clave, archivo, x = "0.5", y = "0.5"] = valores;

if (!clave) {
  for (const [k, f] of Object.entries(espacios)) {
    const notas = [SIN_FONDO.has(k) && "PNG sin fondo", MEDIDAS[k] && `rehacer ${MEDIDAS[k]}`].filter(Boolean).join("; ");
    console.log(`${k.padEnd(22)} ${String(f.ancho).padStart(4)} × ${String(f.alto).padEnd(4)}  ${notas}`);
  }
  process.exit(0);
}

const salir = (texto) => {
  console.error(texto);
  process.exit(1);
};
const foto = espacios[clave];
if (!foto) salir(`No existe el espacio «${clave}». Sin argumentos se ve la lista.`);
if (!archivo || !existsSync(archivo)) salir("Falta la foto o la ruta no existe.");
if (MEDIDAS[clave] && !medida) salir(`«${clave}» se mueve con mapas medidos sobre la foto actual. Primero hay que rehacer: ${MEDIDAS[clave]}. Después, repita con --medida.`);

const { data, info } = await sharp(archivo).rotate().toBuffer({ resolveWithObject: true });
if (info.width < foto.ancho || info.height < foto.alto) salir(`La foto mide ${info.width} × ${info.height} y este espacio pide al menos ${foto.ancho} × ${foto.alto}.`);
const transparente = info.channels === 4 && !(await sharp(data).stats()).isOpaque;
if (SIN_FONDO.has(clave) && !transparente) salir(`«${clave}» necesita un PNG con el fondo transparente.`);

/** Recorta a la proporción pedida, alrededor del punto elegido. */
function recortar(razon) {
  const width = Math.min(info.width, Math.round(info.height * razon));
  const height = Math.min(info.height, Math.round(info.width / razon));
  const borde = (total, lado, centro) => Math.round(Math.min(total - lado, Math.max(0, total * centro - lado / 2)));
  return sharp(data)
    .extract({ left: borde(info.width, width, +x), top: borde(info.height, height, +y), width, height })
    .png({ compressionLevel: 1 })
    .toBuffer();
}

/** La escena de informes imprime la foto en tinta verde sobre papel contable. */
async function entintar(entrada) {
  const { data: gris, info: g } = await sharp(entrada).greyscale().normalise({ lower: 1, upper: 99 }).raw().toBuffer({ resolveWithObject: true });
  const [oscuro, medio, claro] = [[11, 44, 34], [93, 138, 114], [207, 226, 210]];
  const tinta = Buffer.alloc(g.width * g.height * 3);
  for (let i = 0; i < g.width * g.height; i++) {
    let v = (gris[i * g.channels] / 255) ** 0.86;
    // El borde de arriba se funde con el papel de la página.
    const alto = Math.floor(i / g.width) / g.height;
    v += (1 - v) * Math.max(0, 1 - alto / 0.16) ** 1.5;
    const [a, b, t] = v < 0.5 ? [oscuro, medio, v * 2] : [medio, claro, Math.min(1, (v - 0.5) * 2.25)];
    for (let c = 0; c < 3; c++) tinta[i * 3 + c] = a[c] + (b[c] - a[c]) * t;
  }
  return sharp(tinta, { raw: { width: g.width, height: g.height, channels: 3 } }).png().toBuffer();
}

async function guardar(destino, lista, anchos) {
  mkdirSync(path.dirname(destino), { recursive: true });
  for (const ancho of anchos) {
    const base = () => sharp(lista).resize(ancho);
    await base().avif({ quality: transparente ? 52 : 46, effort: 5 }).toFile(`${destino}-${ancho}.avif`);
    await base().webp({ quality: transparente ? 74 : 66, alphaQuality: 90, effort: 5, smartSubsample: true }).toFile(`${destino}-${ancho}.webp`);
    const kb = ["avif", "webp"].map((e) => `${e} ${Math.round(statSync(`${destino}-${ancho}.${e}`).size / 1024)} KB`);
    console.log(`${path.basename(destino)}-${ancho}: ${kb.join(", ")}`);
  }
}

const recorte = await recortar(foto.ancho / foto.alto);
await guardar(path.join(salida, foto.base), clave === "archivo" ? await entintar(recorte) : recorte, foto.anchos);
if (ALTAS.has(clave)) await guardar(path.join(salida, `/sitio/${clave}/alta`), await recortar(ALTA[0] / ALTA[1]), [600, 1100]);
console.log("Listo. Falta actualizar alt, autor y origen en apps/systems/src/content/imagenes.ts y volver a compilar.");
