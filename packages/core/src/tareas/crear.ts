import { revalidatePath } from "next/cache";
import { getDB } from "../db";
import type { DatosTarea, TipoTarea } from "./tipos";

/**
 * Crea una tarea, sin duplicar.
 *
 * La misma causa puede dispararse varias veces —se pulsa "redactar mensaje" dos
 * veces sobre el mismo prospecto con la factura ilegible— y una lista con la
 * misma tarea repetida deja de leerse. Si ya hay una pendiente del mismo tipo
 * para el mismo prospecto, se actualiza en vez de añadir otra.
 */
export async function crearTarea(t: {
  tipo: TipoTarea;
  titulo: string;
  detalle?: string;
  quoteId?: number | null;
  conversationId?: string | null;
  datos?: DatosTarea;
  venceEn?: string | null;
}): Promise<void> {
  try {
    const db = await getDB();

    const existente = t.quoteId
      ? await db.get(
          `SELECT id FROM tareas WHERE estado = 'pendiente' AND tipo = ? AND quoteId = ?`,
          [t.tipo, t.quoteId],
        )
      : null;

    if (existente) {
      await db.run(`UPDATE tareas SET titulo = ?, detalle = ?, datos = ? WHERE id = ?`, [
        t.titulo,
        t.detalle ?? "",
        JSON.stringify(t.datos ?? {}),
        existente.id,
      ]);
      revalidatePath("/admin/ia-assistant/tareas");
      return;
    }

    await db.run(
      `INSERT INTO tareas (tipo, titulo, detalle, quoteId, conversationId, datos, venceEn)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        t.tipo,
        t.titulo,
        t.detalle ?? "",
        t.quoteId ?? null,
        t.conversationId ?? null,
        JSON.stringify(t.datos ?? {}),
        t.venceEn ?? null,
      ],
    );

    revalidatePath("/admin/ia-assistant/tareas");
  } catch (error) {
    // Lo que la causó ya pasó: que falle la tarea no puede tumbar el aviso ni el mensaje.
    console.error(error);
  }
}
