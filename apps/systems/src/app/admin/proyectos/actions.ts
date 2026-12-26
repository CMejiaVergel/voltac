"use server";

import { revalidatePath } from "next/cache";
import { getDB } from "@/lib/db";
import { confirmarAccionSensible } from "@voltac/core/confirmar";
import { SIN_PERMISO, conPermiso } from "@voltac/core/permiso";
import { guardarFoto } from "@voltac/core/uploads/guardar";
import { auditar } from "@voltac/core/usuarios";
import { currentVertical } from "@voltac/core/vertical";
import { cifrasDe, enLista, falta } from "./comun";

export interface Respuesta {
  error?: string;
}

const AQUI = "/admin/proyectos";

function refrescar() {
  revalidatePath(AQUI);
  revalidatePath("/proyectos");
}

const texto = (f: FormData, campo: string, largo = 4000) => String(f.get(campo) ?? "").trim().slice(0, largo);

/** Crea o cambia un proyecto. Como borrador basta el título; para publicarlo tiene que estar completo. */
export async function guardarProyecto(id: number | null, f: FormData): Promise<Respuesta> {
  const persona = await conPermiso(AQUI);
  if (!persona) return { error: SIN_PERMISO };
  try {
    const db = await getDB();
    const antes = id ? await db.get("SELECT imageUrl, isPublished FROM projects WHERE id = ?", [id]) : null;
    if (id && !antes) return { error: "Ese proyecto ya no existe." };

    const p = {
      title: texto(f, "title", 160),
      techType: texto(f, "techType", 80),
      challenge: texto(f, "challenge"),
      solution: texto(f, "solution"),
      metrics: JSON.stringify(cifrasDe(texto(f, "metrics")).filter((c) => c.label && c.value)),
      isPublished: f.get("publicar") === "1" ? 1 : 0,
    };
    if (!p.title) return { error: "Ponle un título." };

    const foto = f.get("foto");
    const nueva = foto instanceof File && foto.size > 0;
    const quedaFoto = nueva || (f.get("sinFoto") !== "1" && antes?.imageUrl);
    const faltan = p.isPublished ? falta({ ...p, imageUrl: quedaFoto }) : [];
    if (faltan.length) return { error: `Para publicarlo falta ${enLista(faltan)}.` };

    const imageUrl = nueva ? await guardarFoto(foto, "projects") : quedaFoto ? antes!.imageUrl : null;
    const valores = [p.title, p.techType, p.challenge, p.solution, p.metrics, imageUrl, p.isPublished];
    if (id) await db.run("UPDATE projects SET title = ?, techType = ?, challenge = ?, solution = ?, metrics = ?, imageUrl = ?, isPublished = ? WHERE id = ?", [...valores, id]);
    else await db.run("INSERT INTO projects (title, techType, challenge, solution, metrics, imageUrl, isPublished) VALUES (?, ?, ?, ?, ?, ?, ?)", valores);

    if (p.isPublished !== Number(antes?.isPublished ?? 0)) {
      await auditar({ usuario: persona.usuario, rol: persona.rol, vertical: currentVertical(), accion: p.isPublished ? "proyecto_publicado" : "proyecto_ocultado", detalle: p.title });
    }
    refrescar();
    return {};
  } catch (error) {
    return { error: error instanceof Error ? error.message : "No se pudo guardar." };
  }
}

export async function publicarProyecto(id: number, publicar: boolean): Promise<Respuesta> {
  const persona = await conPermiso(AQUI);
  if (!persona) return { error: SIN_PERMISO };
  const db = await getDB();
  const p = await db.get("SELECT * FROM projects WHERE id = ?", [id]);
  if (!p) return { error: "Ese proyecto ya no existe." };
  const faltan = publicar ? falta(p) : [];
  if (faltan.length) return { error: `Para publicarlo falta ${enLista(faltan)}.` };
  await db.run("UPDATE projects SET isPublished = ? WHERE id = ?", [publicar ? 1 : 0, id]);
  await auditar({ usuario: persona.usuario, rol: persona.rol, vertical: currentVertical(), accion: publicar ? "proyecto_publicado" : "proyecto_ocultado", detalle: p.title });
  refrescar();
  return {};
}

export async function borrarProyecto(id: number, clave: string): Promise<Respuesta> {
  if (!(await conPermiso(AQUI))) return { error: SIN_PERMISO };
  const db = await getDB();
  const p = await db.get("SELECT title FROM projects WHERE id = ?", [id]);
  const confirmacion = await confirmarAccionSensible(clave, "proyecto_eliminado", p?.title ?? `proyecto ${id}`);
  if (!confirmacion.ok) return { error: confirmacion.error };
  await db.run("DELETE FROM projects WHERE id = ?", [id]);
  refrescar();
  return {};
}
