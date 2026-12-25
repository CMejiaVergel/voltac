/**
 * Fotos del sitio público.
 *
 * Todas son de referencia (Unsplash, licencia gratuita que permite uso
 * comercial) y están pensadas para cambiarse por fotos propias. Qué debe
 * mostrar cada una, a qué tamaño y con qué luz está en
 * `Guides/Imagenes_del_sitio.md`.
 *
 * Nadie de estas fotos trabaja en Voltac: no se les pone nombre ni cargo.
 */
export interface Foto {
  /** Carpeta y nombre dentro de `public/sitio`, sin ancho ni extensión. */
  base: string;
  anchos: number[];
  ancho: number;
  alto: number;
  alt: string;
  autor: string;
  origen: string;
  /** Mapa de profundidad: blanco = cerca. */
  prof?: string;
}

export const FOTOS = {
  puerto: {
    base: "/sitio/puerto/foto",
    anchos: [1600, 2400],
    ancho: 2400,
    alto: 1600,
    alt: "Dos ingenieros con casco y chaleco revisan la operación en una tableta, en un patio de contenedores al amanecer",
    autor: "@harisillahi",
    origen: "https://unsplash.com/photos/V89PqZteK-k",
    prof: "/sitio/puerto/prof.webp",
  },
  losa: {
    base: "/sitio/losa/foto",
    anchos: [1200, 2000],
    ancho: 2000,
    alto: 2048,
    alt: "Siete personas del equipo de obra, con casco y chaleco, revisan una losa recién fundida vista desde el aire",
    autor: "@sunburned_surveyor",
    origen: "https://unsplash.com/photos/x-ghf9LjrVg",
  },
  archivo: {
    base: "/sitio/archivo/foto",
    anchos: [1200, 2000],
    ancho: 2000,
    alto: 1597,
    alt: "Oficina de principios del siglo veinte: empleados copian y archivan papeles a mano entre muebles llenos de cajones",
    autor: "@smithsonian",
    origen: "https://unsplash.com/photos/1DmEae_U42k",
  },
  tubo: {
    base: "/sitio/tubo/foto",
    anchos: [1400, 2400],
    ancho: 2400,
    alto: 1600,
    alt: "Puente de tuberías de una planta industrial con un tubo principal pintado de fucsia",
    autor: "@martinadams",
    origen: "https://unsplash.com/photos/a_PDPUPuNZ8",
  },
  muro: {
    base: "/sitio/contenedores/foto",
    anchos: [1400, 2200],
    ancho: 2200,
    alto: 1467,
    alt: "Pared de contenedores de muchos colores apilados en un puerto",
    autor: "@justmejuliee",
    origen: "https://unsplash.com/photos/Izgf00cJd5I",
  },
  carpeta: {
    base: "/sitio/personas/carpeta",
    anchos: [700, 1139],
    ancho: 1139,
    alto: 1677,
    alt: "Operario con overol azul y casco blanco anota en una carpeta de papel",
    autor: "@fotospk",
    origen: "https://unsplash.com/photos/rDgv5Q1J6js",
  },
  tableta: {
    base: "/sitio/personas/tableta",
    anchos: [700, 1200],
    ancho: 1200,
    alto: 1433,
    alt: "Supervisor con casco blanco y chaleco naranja consulta una tableta",
    autor: "@fotospk",
    origen: "https://unsplash.com/photos/QPRAhc5AqXg",
  },
  inspeccion: {
    base: "/sitio/personas/inspeccion",
    anchos: [700, 1200],
    ancho: 1200,
    alto: 1251,
    alt: "Inspector con casco amarillo y chaleco verde registra datos en una tableta",
    autor: "@fotospk",
    origen: "https://unsplash.com/photos/uxh0dbmNoWc",
  },
  salida: {
    base: "/sitio/salida/foto",
    anchos: [1200, 2200],
    ancho: 2200,
    alto: 1467,
    alt: "Operario con casco al terminar el turno, a contraluz del atardecer",
    autor: "@infinara",
    origen: "https://unsplash.com/photos/ApthFQI_9bo",
  },
  noche: {
    base: "/sitio/noche/foto",
    anchos: [1200, 2200],
    ancho: 2200,
    alto: 1469,
    alt: "Planta industrial encendida de noche",
    autor: "@toowaaw",
    origen: "https://unsplash.com/photos/qObu9oxpjSs",
  },
  equipo: {
    base: "/sitio/losa/equipo",
    anchos: [760, 1200],
    ancho: 1200,
    alto: 1500,
    alt: "Equipo de obra con casco y chaleco conversa sobre una losa; sus sombras se alargan en el concreto",
    autor: "@sunburned_surveyor",
    origen: "https://unsplash.com/photos/x-ghf9LjrVg",
  },
  reloj: {
    base: "/sitio/reloj/foto",
    anchos: [1200, 2200],
    ancho: 2200,
    alto: 1650,
    alt: "Torre del Reloj de Cartagena, amarilla contra el cielo despejado, con gente cruzando la plaza",
    autor: "@sarmiente",
    origen: "https://unsplash.com/photos/oY-wv4XitLY",
  },
  valvula: {
    base: "/sitio/valvula/foto",
    anchos: [1200, 2200],
    ancho: 2200,
    alto: 1467,
    alt: "Una mano gira una válvula roja en una planta",
    autor: "@ginnta",
    origen: "https://unsplash.com/photos/RWkyNIg5psk",
  },
  aerea: {
    base: "/sitio/aerea/foto",
    anchos: [1200, 2200],
    ancho: 2200,
    alto: 1467,
    alt: "Tuberías y ventiladores de una planta vistos desde arriba, como un laberinto",
    autor: "@chuttersnap",
    origen: "https://unsplash.com/photos/_EFvjSgbw1c",
  },
  bodega: {
    base: "/sitio/bodega/foto",
    anchos: [1000, 1800],
    ancho: 1800,
    alto: 1200,
    alt: "Pasillo de una bodega con repuestos y materiales ordenados en gavetas amarillas",
    autor: "@sulyok_imaging",
    origen: "https://images.unsplash.com/photo-1586528116493-a029325540fa",
  },
  taller: {
    base: "/sitio/taller/foto",
    anchos: [1000, 1800],
    ancho: 1800,
    alto: 1200,
    alt: "Un mecánico de brazos fuertes trabaja en un motor eléctrico en el piso de un taller",
    autor: "@handora",
    origen: "https://images.unsplash.com/photo-1649038780045-235e4b6e40b4",
  },
  obra: {
    base: "/sitio/obra/foto",
    anchos: [1000, 1800],
    ancho: 1800,
    alto: 1311,
    alt: "Dos obreros con casco y arnés amarran la varilla de una torre en construcción",
    autor: "@jramos10",
    origen: "https://images.unsplash.com/photo-1531834685032-c34bf0d84c77",
  },
} satisfies Record<string, Foto>;

/** Recortes verticales del índice de `/servicios`: uno por solución, 10 de ancho por 11 de alto. */
export function puerta(clave: string): Foto {
  return {
    base: `/sitio/puertas/${clave}`,
    anchos: [480, 860],
    ancho: 860,
    alto: 946,
    alt: "",
    autor: "",
    origen: "",
  };
}

export function juego(f: Foto, tipo: "avif" | "webp"): string {
  return f.anchos.map((a) => `${f.base}-${a}.${tipo} ${a}w`).join(", ");
}
