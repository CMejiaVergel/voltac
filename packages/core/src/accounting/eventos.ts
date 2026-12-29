import { esDia } from "../fechas";
import { PRIORIDADES, REPETICIONES } from "./comun";
import { Aviso } from "./servidor";

/* eslint-disable-next-line @typescript-eslint/no-explicit-any */
export function leerEvento(d: Record<string, any>) {
  const title = String(d.title ?? "").trim();
  if (!title) throw new Aviso("Escribe el título.");
  if (!esDia(d.date)) throw new Aviso("Falta la fecha.");
  return {
    title,
    type: String(d.type || "general"),
    date: d.date.slice(0, 10),
    time: /^\d{2}:\d{2}/.test(d.time ?? "") ? d.time.slice(0, 5) : null,
    description: String(d.description ?? "").trim(),
    // Un plazo con la DIAN no es de prioridad media.
    priority: d.type === "Tributario" ? "Alta" : PRIORIDADES.includes(d.priority) ? d.priority : "Media",
    recurrence: d.recurrence in REPETICIONES ? d.recurrence : "none",
  };
}
