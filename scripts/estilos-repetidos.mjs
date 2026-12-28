// node scripts/estilos-repetidos.mjs
//
// Al pasar de una página a otra sin recargar, el navegador conserva los estilos de la anterior. Si dos páginas le
// dan reglas a una clase con el mismo nombre, se mezclan: la página se ve bien al abrirla directo y dañada al llegar
// navegando. Así se dañó una pieza de un artículo que compartía nombre con una escena del inicio.
//
// Esto revisa que ninguna clase tenga reglas en dos grupos de páginas y corta la compilación si encuentra una.
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const FUENTE = join(dirname(fileURLToPath(import.meta.url)), "../apps/systems/src");
const CARPETA = join(FUENTE, "components/sitio");
/** Cada carpeta tiene los estilos de unas páginas. Las que no están aquí (marco, vistazos) van en todas. */
const GRUPOS = ["escenas", "servicios", "contacto", "lectura", "articulo"];

/** Las clases de las que depende cada regla: la primera después de `.sitio`, suelta o dentro de `:is()`. */
function clases(css) {
  const halladas = new Set();
  for (const [, regla] of css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{/g)) {
    const selector = regla.trim();
    if (!selector.startsWith(".sitio")) continue;
    // Las comas que separan reglas, no las que van entre paréntesis.
    for (const parte of selector.split(/,(?![^()]*\))/)) {
      const primero = parte.trim().replace(/^\.sitio(?:\[[^\]]*\]|:not\([^)]*\)|:has\([^)]*\))*\s*>?\s*/, "").split(/\s+(?![^()]*\))/)[0];
      for (const [, clase] of primero.replace(/:(?:not|has)\([^)]*\)/g, "").matchAll(/\.([\w-]+)/g)) halladas.add(clase);
    }
  }
  return halladas;
}

const donde = new Map();
for (const grupo of GRUPOS) {
  for (const archivo of readdirSync(join(CARPETA, grupo), { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".css"))) {
    const ruta = join(CARPETA, grupo, archivo);
    for (const clase of clases(readFileSync(ruta, "utf8"))) {
      if (!donde.has(clase)) donde.set(clase, new Map());
      donde.get(clase).set(grupo, relative(FUENTE, ruta).replaceAll("\\", "/"));
    }
  }
}

const repetidas = [...donde].filter(([, grupos]) => grupos.size > 1);
for (const [clase, grupos] of repetidas) console.error(`.${clase} tiene reglas en ${[...grupos.values()].join(" y en ")}`);
if (repetidas.length) {
  console.error("Cámbiele el nombre en uno de los dos: los estilos de una página siguen cargados al pasar a otra.");
  process.exit(1);
}
console.log(`Estilos sin nombres repetidos entre páginas (${donde.size} clases).`);
