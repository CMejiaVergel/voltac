import { instante } from "@voltac/core/fechas";

/** «3 de agosto de 2026», siempre con la hora de Colombia y no con la del servidor. */
export function fechaLarga(fecha: string): string {
  const d = instante(fecha);
  if (!d) return fecha;
  return d.toLocaleDateString("es-CO", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "America/Bogota",
  });
}
