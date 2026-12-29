import { cache } from "react";
import { instante } from "@voltac/core/fechas";
import { conPermiso } from "@voltac/core/permiso";
import { getDB } from "@/lib/db";
import { VISIBLE, VISTA_PREVIA, etiquetasDe } from "@/lib/noticias";
import { textoDe } from "./cuerpo";
import { minutosDe, palabras } from "./texto";
import { temaDe, tonoDe, type Tono } from "./tonos";

/** Un artículo como lo necesita la página: con su color, su tema y sus fechas ya resueltos. */
export interface Articulo {
  id: number;
  titulo: string;
  slug: string;
  resumen: string;
  descripcion: string;
  cuerpo: string;
  portada: string | null;
  portadaAlt: string;
  tema: string;
  tipo: string;
  tono: Tono;
  etiquetas: string[];
  fuentes: string[];
  publicado: string;
  /** Vacío si no ha cambiado desde que salió. */
  actualizado: string;
  minutos: number;
  palabras: number;
}

/* eslint-disable-next-line @typescript-eslint/no-explicit-any */
function aArticulo(f: Record<string, any>): Articulo {
  const texto = textoDe(f.cuerpo ?? "");
  const salio = instante(f.fecha_publicacion);
  const cambio = instante(f.fecha_actualizacion);
  return {
    id: f.id,
    titulo: f.titulo,
    slug: f.slug,
    resumen: f.resumen ?? "",
    descripcion: f.descripcion ?? "",
    cuerpo: f.cuerpo ?? "",
    portada: f.imagen_portada || null,
    portadaAlt: f.portada_alt ?? "",
    tema: f.tema ?? "",
    tipo: f.tipo ?? "",
    tono: tonoDe(f.tono || temaDe(f.tema)?.tono),
    etiquetas: etiquetasDe(f.keywords),
    fuentes: String(f.fuentes ?? "").split("\n").map((l) => l.trim()).filter(Boolean),
    publicado: f.fecha_publicacion,
    // Un arreglo el mismo día no es una actualización que le importe a quien lee.
    actualizado: salio && cambio && +cambio - +salio > 36e5 * 24 ? f.fecha_actualizacion : "",
    minutos: minutosDe(texto),
    palabras: palabras(texto),
  };
}

/** El artículo de esa dirección. El que no se ha publicado solo lo ve quien puede escribir. */
export const articuloDe = cache(async (slug: string, borrador: boolean): Promise<{ articulo: Articulo; previa: boolean } | null> => {
  const db = await getDB();
  if (slug === VISTA_PREVIA) {
    const persona = await conPermiso("/admin/news");
    const guardada = persona && (await db.get("SELECT datos FROM news_previas WHERE usuario = ?", [persona.usuario]));
    return guardada ? { articulo: aArticulo({ id: 0, ...JSON.parse(guardada.datos) }), previa: true } : null;
  }
  const fila = await db.get(`SELECT * FROM news_entries WHERE slug = ? AND ${VISIBLE}`, [slug]);
  if (fila) return { articulo: aArticulo(fila), previa: false };
  if (!borrador || !(await conPermiso("/admin/news"))) return null;
  const oculto = await db.get("SELECT * FROM news_entries WHERE slug = ?", [slug]);
  return oculto ? { articulo: aArticulo(oculto), previa: true } : null;
});

/** Todos los que ya se pueden leer, del más nuevo al más viejo. */
export const publicados = cache(async (): Promise<Articulo[]> => {
  const db = await getDB();
  return (await db.all(`SELECT * FROM news_entries WHERE ${VISIBLE} ORDER BY fecha_publicacion DESC, id DESC`)).map(aArticulo);
});

/** Tres más para seguir: primero los del mismo tema, después los que comparten etiquetas. */
export async function relacionados(a: Articulo): Promise<Articulo[]> {
  const cerca = (o: Articulo) => (o.tema && o.tema === a.tema ? 3 : 0) + o.etiquetas.filter((e) => a.etiquetas.includes(e)).length;
  return (await publicados())
    .filter((o) => o.id !== a.id && o.slug !== a.slug)
    .sort((x, y) => cerca(y) - cerca(x))
    .slice(0, 3);
}
