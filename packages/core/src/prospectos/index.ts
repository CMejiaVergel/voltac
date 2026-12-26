import { getDB } from "../db";
import { currentVertical } from "../vertical";
import { ESTADO_AL_ENTRAR, avanza, cerrada, etapaDe } from "./etapas";

/** El panel de Energy conserva dos nombres distintos en sus desplegables. */
const comoLaLlamaLaMarca = (etapa: string) =>
  currentVertical() === "energy" ? ({ "Cotización Enviada": "Propuesta enviada", "Reunión Agendada": "En análisis" }[etapa] ?? etapa) : etapa;

export async function anotarEnLead(id: number | string, texto: string, autor: string, automatica = true): Promise<void> {
  const db = await getDB();
  await db.run("INSERT INTO notes (quoteId, content, author, isSystem) VALUES (?, ?, ?, ?)", [id, texto, autor, automatica ? 1 : 0]);
}

/**
 * Cambia a un lead de etapa con todo lo que eso arrastra.
 *
 * Hay una sola forma de hacerlo porque un cierre a medias engaña: quedaban leads en «Ganado»
 * con el estado en «Pendiente de contacto» y un seguimiento vencido que nadie podía quitar.
 */
export async function ponerEnEtapa(
  id: number | string,
  etapa: string,
  { estado, motivo, seguimiento }: { estado?: string; motivo?: string; seguimiento?: string } = {},
): Promise<void> {
  const db = await getDB();
  const cierra = cerrada(etapa);
  await db.run(
    `UPDATE quotes SET stage = ?, status = ?, lostReason = ?,
            closedAt = ${cierra ? "COALESCE(closedAt, CURRENT_TIMESTAMP)" : "NULL"},
            followUpDate = ${cierra ? "NULL" : "COALESCE(?, followUpDate)"}
     WHERE id = ?`,
    [comoLaLlamaLaMarca(etapa), estado ?? ESTADO_AL_ENTRAR[etapaDe(etapa)], motivo ?? null, ...(cierra ? [] : [seguimiento || null]), id],
  );
}

const POR_COTIZACION: Record<string, { etapa?: string; estado: string; dicho: string }> = {
  Enviada: { etapa: "Cotización Enviada", estado: "Esperando respuesta", dicho: "enviada" },
  Aceptada: { etapa: "Ganado", estado: "Cerrado", dicho: "aceptada" },
  Rechazada: { estado: "Requiere seguimiento", dicho: "rechazada" },
};

/**
 * Lo que pasa con una cotización se refleja en el lead del que salió.
 *
 * El rechazo no lo da por perdido: casi siempre se negocia, y cerrarlo es una decisión de quien
 * lo atiende. La contabilidad es una sola para las marcas y los leads no, así que si la
 * cotización es de otra marca aquí no hay nada que mover.
 */
export async function avisarAlLead(cotizacion: { number: string; lead_ref?: string | null }, estado: string, autor: string): Promise<void> {
  const [marca, id] = String(cotizacion.lead_ref ?? "").split(":");
  const cambio = POR_COTIZACION[estado];
  if (!id || !cambio || marca !== currentVertical()) return;
  try {
    const db = await getDB();
    const lead = await db.get("SELECT stage FROM quotes WHERE id = ?", [id]);
    if (!lead) return;
    if (cambio.etapa && avanza(lead.stage, cambio.etapa)) await ponerEnEtapa(id, cambio.etapa);
    else if (!cerrada(lead.stage)) await db.run("UPDATE quotes SET status = ? WHERE id = ?", [cambio.estado, id]);
    await anotarEnLead(id, `Cotización ${cotizacion.number} ${cambio.dicho}.`, autor);
  } catch (error) {
    // La cotización ya quedó guardada: que falle el aviso no puede hacer creer que no.
    console.error(error);
  }
}
