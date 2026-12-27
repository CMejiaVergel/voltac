"use server";

import { revalidatePath } from "next/cache";
import { getDB } from "@/lib/db";
import { limpiarCuerpo } from "@/lib/articulo/cuerpo";
import { impide } from "@/lib/articulo/revision";
import { TEMAS, TIPOS, TONOS } from "@/lib/articulo/tonos";
import { VISTA_PREVIA } from "@/lib/noticias";
import { confirmarAccionSensible } from "@voltac/core/confirmar";
import { SIN_PERMISO, conPermiso, type Persona } from "@voltac/core/permiso";
import { auditar } from "@voltac/core/usuarios";
import { currentVertical } from "@voltac/core/vertical";
import { LARGO_RESUMEN, conTexto, deCampo, direccion, estadoDe, type Escrito } from "./comun";

export interface Respuesta {
  error?: string;
}

const AQUI = "/admin/news";
const AHORA = () => new Date().toISOString().slice(0, 19).replace("T", " ");

function refrescar(...slugs: string[]) {
  for (const ruta of [AQUI, "/noticias", "/", "/sitemap.xml", "/llms.txt", "/noticias/rss.xml", ...slugs.map((s) => `/noticias/${s}`)]) revalidatePath(ruta);
}

const anotar = (p: Persona, accion: string, detalle: string) => auditar({ usuario: p.usuario, rol: p.rol, vertical: currentVertical(), accion, detalle });

/** Lo escrito, limpio y con la forma en que se guarda. El texto trae solo formato: nada que se ejecute. */
function aFila(e: Escrito) {
  const t = (v: unknown, largo: number) => String(v ?? "").trim().slice(0, largo);
  const una = (v: unknown, lista: object) => (Object.hasOwn(lista, String(v)) ? String(v) : null);
  return {
    titulo: t(e.titulo, 200),
    resumen: t(e.resumen, LARGO_RESUMEN),
    cuerpo: limpiarCuerpo(String(e.cuerpo ?? "")),
    imagen_portada: /^\/[\w./-]+$/.test(e.imagen ?? "") && !e.imagen!.startsWith("//") ? e.imagen : null,
    portada_alt: t(e.portada_alt, 240),
    tema: una(e.tema, TEMAS),
    tono: una(e.tono, TONOS),
    tipo: una(e.tipo, TIPOS),
    descripcion: t(e.descripcion, 300),
    keywords: JSON.stringify([...new Set((Array.isArray(e.keywords) ? e.keywords : []).map((k) => t(k, 60)).filter(Boolean))].slice(0, 20)),
    fuentes: t(e.fuentes, 6000),
  };
}

/**
 * Crea o cambia una noticia. Como borrador basta el título; para publicarla tiene que decir algo.
 *
 * La fecha es la de publicación, no la del día en que se empezó a escribir: una nota que pasó
 * dos semanas en borrador salía ya vieja. Con una fecha futura queda programada y aparece sola.
 */
export async function guardarNoticia(id: number | null, e: Escrito, publicar: boolean): Promise<Respuesta> {
  const persona = await conPermiso(AQUI);
  if (!persona) return { error: SIN_PERMISO };
  try {
    const db = await getDB();
    const antes = id ? await db.get("SELECT * FROM news_entries WHERE id = ?", [id]) : null;
    if (id && !antes) return { error: "Esa noticia ya no existe." };

    const escrito = aFila(e);
    if (!escrito.titulo) return { error: "Ponle un título." };
    if (publicar && !conTexto(escrito.cuerpo)) return { error: "Para publicarla falta el texto." };
    const pega = publicar && impide(escrito.cuerpo, escrito.resumen);
    if (pega) return { error: pega };

    let pedida = direccion(String(e.slug ?? "")) || direccion(escrito.titulo) || "noticia";
    if (pedida === VISTA_PREVIA) pedida += "-1";
    let slug = pedida;
    for (let n = 2; await db.get("SELECT 1 FROM news_entries WHERE slug = ? AND id <> ?", [slug, id ?? 0]); n++) slug = `${pedida}-${n}`;

    const cuando = String(e.fecha ?? "");
    const fila = {
      ...escrito,
      slug,
      estado: publicar ? 1 : 0,
      fecha_publicacion: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(cuando) ? deCampo(cuando) : antes?.estado === 1 ? antes.fecha_publicacion : AHORA(),
      fecha_actualizacion: AHORA(),
    };
    const claves = Object.keys(fila);
    if (id) await db.run(`UPDATE news_entries SET ${claves.map((c) => `${c} = ?`).join(", ")} WHERE id = ?`, [...Object.values(fila), id]);
    else await db.run(`INSERT INTO news_entries (${claves.join(", ")}) VALUES (${claves.map(() => "?").join(", ")})`, Object.values(fila));

    const ahora = estadoDe(fila);
    if (ahora !== (antes ? estadoDe(antes) : "Borrador")) await anotar(persona, `noticia_${ahora.toLowerCase()}`, fila.titulo);
    refrescar(slug, ...(antes ? [antes.slug] : []));
    return {};
  } catch (error) {
    return { error: error instanceof Error ? error.message : "No se pudo guardar." };
  }
}

/** Deja lo que se está escribiendo donde solo esa persona lo ve, para mirarlo ya puesto en la página. */
export async function guardarPrevia(e: Escrito): Promise<Respuesta> {
  const persona = await conPermiso(AQUI);
  if (!persona) return { error: SIN_PERMISO };
  const db = await getDB();
  const fila = { ...aFila(e), slug: direccion(String(e.slug ?? "")), fecha_publicacion: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(e.fecha) ? deCampo(e.fecha) : AHORA() };
  await db.run("INSERT OR REPLACE INTO news_previas (usuario, datos, creada) VALUES (?, ?, ?)", [persona.usuario, JSON.stringify(fila), AHORA()]);
  return {};
}

/** Publica ya mismo o devuelve a borrador, una o varias. */
export async function publicarNoticias(ids: number[], publicar: boolean): Promise<Respuesta> {
  const persona = await conPermiso(AQUI);
  if (!persona) return { error: SIN_PERMISO };
  const db = await getDB();
  const notas = await db.all(`SELECT * FROM news_entries WHERE id IN (${ids.map(() => "?").join(",")})`, ids);
  for (const n of publicar ? notas : []) {
    if (!conTexto(n.cuerpo)) return { error: `Falta el texto de «${n.titulo}».` };
    const pega = impide(n.cuerpo, n.resumen ?? "");
    if (pega) return { error: `«${n.titulo}»: ${pega}` };
  }

  for (const n of notas) {
    const estaba = estadoDe(n);
    if (publicar ? estaba === "Publicada" : estaba === "Borrador") continue;
    await db.run(`UPDATE news_entries SET estado = ?, fecha_publicacion = ?, fecha_actualizacion = ? WHERE id = ?`, [publicar ? 1 : 0, publicar ? AHORA() : n.fecha_publicacion, AHORA(), n.id]);
    await anotar(persona, publicar ? "noticia_publicada" : "noticia_borrador", n.titulo);
  }
  refrescar(...notas.map((n) => n.slug));
  return {};
}

export async function borrarNoticias(ids: number[], clave: string): Promise<Respuesta> {
  if (!(await conPermiso(AQUI))) return { error: SIN_PERMISO };
  const db = await getDB();
  const cuales = ids.map(() => "?").join(",");
  const notas = await db.all(`SELECT titulo, slug FROM news_entries WHERE id IN (${cuales})`, ids);
  const confirmacion = await confirmarAccionSensible(clave, "noticias_eliminadas", notas.map((n) => n.titulo).join(", ").slice(0, 300));
  if (!confirmacion.ok) return { error: confirmacion.error };
  await db.run(`DELETE FROM news_entries WHERE id IN (${cuales})`, ids);
  refrescar(...notas.map((n) => n.slug));
  return {};
}
