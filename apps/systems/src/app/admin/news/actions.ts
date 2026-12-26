"use server";

import { revalidatePath } from "next/cache";
import { getDB } from "@/lib/db";
import { etiquetasDe } from "@/lib/noticias";
import { confirmarAccionSensible } from "@voltac/core/confirmar";
import { SIN_PERMISO, conPermiso, type Persona } from "@voltac/core/permiso";
import { guardarFoto } from "@voltac/core/uploads/guardar";
import { auditar } from "@voltac/core/usuarios";
import { currentVertical } from "@voltac/core/vertical";
import { conTexto, deCampo, direccion, estadoDe } from "./comun";

export interface Respuesta {
  error?: string;
}

const AQUI = "/admin/news";
const AHORA = () => new Date().toISOString().slice(0, 19).replace("T", " ");

function refrescar(...slugs: string[]) {
  for (const ruta of [AQUI, "/noticias", "/", "/sitemap.xml", ...slugs.map((s) => `/noticias/${s}`)]) revalidatePath(ruta);
}

const anotar = (p: Persona, accion: string, detalle: string) => auditar({ usuario: p.usuario, rol: p.rol, vertical: currentVertical(), accion, detalle });

/**
 * Crea o cambia una noticia. Como borrador basta el título; para publicarla tiene que decir algo.
 *
 * La fecha es la de publicación, no la del día en que se empezó a escribir: una nota que pasó
 * dos semanas en borrador salía ya vieja. Con una fecha futura queda programada y aparece sola.
 */
export async function guardarNoticia(id: number | null, f: FormData): Promise<Respuesta> {
  const persona = await conPermiso(AQUI);
  if (!persona) return { error: SIN_PERMISO };
  try {
    const db = await getDB();
    const antes = id ? await db.get("SELECT * FROM news_entries WHERE id = ?", [id]) : null;
    if (id && !antes) return { error: "Esa noticia ya no existe." };

    const titulo = String(f.get("titulo") ?? "").trim().slice(0, 200);
    const cuerpo = String(f.get("cuerpo") ?? "");
    const publicar = f.get("publicar") === "1";
    if (!titulo) return { error: "Ponle un título." };
    if (publicar && !conTexto(cuerpo)) return { error: "Para publicarla falta el texto." };

    const pedida = direccion(String(f.get("slug") ?? "")) || direccion(titulo) || "noticia";
    let slug = pedida;
    for (let n = 2; await db.get("SELECT 1 FROM news_entries WHERE slug = ? AND id <> ?", [slug, id ?? 0]); n++) slug = `${pedida}-${n}`;

    const cuando = String(f.get("fecha") ?? "");
    const fecha = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(cuando) ? deCampo(cuando) : antes?.estado === 1 ? antes.fecha_publicacion : AHORA();

    const foto = f.get("foto");
    const imagen = foto instanceof File && foto.size > 0 ? await guardarFoto(foto, "news") : f.get("sinFoto") === "1" ? null : (antes?.imagen_portada ?? null);

    const fila = {
      titulo,
      slug,
      cuerpo,
      imagen_portada: imagen,
      keywords: JSON.stringify([...new Set(etiquetasDe(String(f.get("keywords") ?? "[]")).map((k) => k.trim()).filter(Boolean))]),
      fuentes: String(f.get("fuentes") ?? "").trim(),
      estado: publicar ? 1 : 0,
      fecha_publicacion: fecha,
      fecha_actualizacion: AHORA(),
    };
    const claves = Object.keys(fila);
    if (id) await db.run(`UPDATE news_entries SET ${claves.map((c) => `${c} = ?`).join(", ")} WHERE id = ?`, [...Object.values(fila), id]);
    else await db.run(`INSERT INTO news_entries (${claves.join(", ")}) VALUES (${claves.map(() => "?").join(", ")})`, Object.values(fila));

    const ahora = estadoDe(fila);
    if (ahora !== (antes ? estadoDe(antes) : "Borrador")) await anotar(persona, `noticia_${ahora.toLowerCase()}`, titulo);
    refrescar(slug, ...(antes ? [antes.slug] : []));
    return {};
  } catch (error) {
    return { error: error instanceof Error ? error.message : "No se pudo guardar." };
  }
}

/** Publica ya mismo o devuelve a borrador, una o varias. */
export async function publicarNoticias(ids: number[], publicar: boolean): Promise<Respuesta> {
  const persona = await conPermiso(AQUI);
  if (!persona) return { error: SIN_PERMISO };
  const db = await getDB();
  const notas = await db.all(`SELECT * FROM news_entries WHERE id IN (${ids.map(() => "?").join(",")})`, ids);
  const vacias = publicar ? notas.filter((n) => !conTexto(n.cuerpo)) : [];
  if (vacias.length) return { error: `Falta el texto de «${vacias[0].titulo}».` };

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
