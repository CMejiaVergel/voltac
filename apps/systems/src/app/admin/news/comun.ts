import { diaDe, instante, verInstante } from "@voltac/core/fechas";
import { llano } from "@voltac/core/texto";

export interface Noticia {
  id: number;
  titulo: string;
  slug: string;
  cuerpo: string;
  imagen_portada: string | null;
  keywords: string | null;
  fuentes: string | null;
  resumen: string | null;
  descripcion: string | null;
  portada_alt: string | null;
  tono: string | null;
  tema: string | null;
  tipo: string | null;
  estado: number;
  fecha_creacion: string;
  fecha_publicacion: string;
  /** Cuántas veces se ha abierto en la página. */
  lecturas: number;
}

/** Lo que se escribe en el formulario, tal como viaja al guardar. */
export interface Escrito {
  titulo: string;
  slug: string;
  resumen: string;
  cuerpo: string;
  imagen: string | null;
  portada_alt: string;
  tema: string;
  tono: string;
  tipo: string;
  descripcion: string;
  keywords: string[];
  fuentes: string;
  /** En blanco: sale apenas se publique. */
  fecha: string;
}

export const LARGO_RESUMEN = 700;

export type Estado = "Borrador" | "Programada" | "Publicada";

export const COLOR: Record<Estado, string> = {
  Borrador: "bg-gray-100 text-gray-600 border-gray-200",
  Programada: "bg-amber-100 text-amber-700 border-amber-200",
  Publicada: "bg-green-100 text-green-700 border-green-200",
};

export function estadoDe(n: Pick<Noticia, "estado" | "fecha_publicacion">): Estado {
  if (n.estado !== 1) return "Borrador";
  return +(instante(n.fecha_publicacion) ?? 0) > Date.now() ? "Programada" : "Publicada";
}

/** La dirección sale del título: «Así funciona la señalización» → «asi-funciona-la-senalizacion». */
export const direccion = (titulo: string) => llano(titulo).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/, "");

/** Si el texto tiene algo además de renglones vacíos. */
export const conTexto = (html: string) => /<img/i.test(html) || html.replace(/<[^>]+>|&nbsp;/g, "").trim().length > 0;

/** Lo que muestra y entrega un campo de fecha y hora: «2026-12-28T07:30», en hora de Colombia. */
export function aCampo(valor: string): string {
  const hora = verInstante(valor, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  return `${diaDe(valor)}T${hora}`;
}
/** Y al revés, como lo guarda la base: en hora universal. */
export const deCampo = (valor: string) => new Date(`${valor}:00-05:00`).toISOString().slice(0, 19).replace("T", " ");
