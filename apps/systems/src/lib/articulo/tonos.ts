/**
 * De qué trata un artículo y con qué color abre.
 *
 * Los colores son los del sitio. Cada fondo va con una tinta que se lee encima; por eso se
 * escogen de esta lista y no de una paleta libre.
 */
export interface Tono {
  nombre: string;
  fondo: string;
  tinta: string;
  /** El fondo es oscuro: la cabecera de la página va en claro. */
  oscuro?: boolean;
}

export const TONOS = {
  sol: { nombre: "Amarillo", fondo: "#f4df5f", tinta: "#241f04" },
  rosa: { nombre: "Rosado", fondo: "#f86ca9", tinta: "#2b0718" },
  naranja: { nombre: "Naranja", fondo: "#ff9a35", tinta: "#2a1200" },
  tarde: { nombre: "Durazno", fondo: "#f7b08a", tinta: "#33140a" },
  contable: { nombre: "Verde claro", fondo: "#bfe0c4", tinta: "#0c3325" },
  cielo: { nombre: "Azul claro", fondo: "#a5cdf1", tinta: "#0c2340" },
  hoja: { nombre: "Verde", fondo: "#1d6b41", tinta: "#ffffff", oscuro: true },
  marino: { nombre: "Azul oscuro", fondo: "#1b2e63", tinta: "#f1efe4", oscuro: true },
  vino: { nombre: "Vino", fondo: "#741c22", tinta: "#fff0e6", oscuro: true },
  noche: { nombre: "Noche", fondo: "#191a38", tinta: "#f3efe4", oscuro: true },
} satisfies Record<string, Tono>;
export type ClaveTono = keyof typeof TONOS;
export const tonoDe = (clave: string | null | undefined): Tono => (TONOS as Record<string, Tono>)[clave ?? ""] ?? TONOS.sol;

/** Lo que Voltac vende, que es también de lo que habla un artículo. `slug` es su lugar en `/servicios`. */
export const TEMAS = {
  planta: { nombre: "Plantas", modulo: "Digital Twins", slug: "planta-en-una-pantalla", tono: "sol" },
  mantenimiento: { nombre: "Mantenimiento", modulo: "Maintenance", slug: "mantenimiento-de-equipos", tono: "cielo" },
  herramientas: { nombre: "Herramientas", modulo: "Tools", slug: "herramientas-y-equipos", tono: "naranja" },
  obras: { nombre: "Obras y proyectos", modulo: "Projects", slug: "avance-de-obras", tono: "contable" },
  medida: { nombre: "Programas a la medida", modulo: "", slug: "programas-a-la-medida", tono: "rosa" },
} satisfies Record<string, { nombre: string; modulo: string; slug: string; tono: ClaveTono }>;
export type ClaveTema = keyof typeof TEMAS;
export const temaDe = (clave: string | null | undefined) => (TEMAS as Record<string, (typeof TEMAS)[ClaveTema]>)[clave ?? ""];

/** Qué clase de artículo es. Los buscadores distinguen una noticia de una explicación. */
export const TIPOS = {
  explicacion: { nombre: "Explicación", esquema: "TechArticle" },
  norma: { nombre: "Norma", esquema: "Article" },
  noticia: { nombre: "Noticia", esquema: "NewsArticle" },
} as const;
export type ClaveTipo = keyof typeof TIPOS;
