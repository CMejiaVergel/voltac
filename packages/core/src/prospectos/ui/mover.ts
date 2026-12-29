import { avisar, preguntar } from "@voltac/core/dialogos";
import { diasHasta, esDia, hoy, sumarDias } from "@voltac/core/fechas";
import { MOTIVOS, etapaDe } from "@voltac/core/prospectos/etapas";
import { moverEtapa } from "./acciones";
import type { Lead } from "@voltac/core/prospectos/comun";

/**
 * Pasa un lead a otra etapa preguntando lo que esa etapa necesita: la fecha de la reunión, cuándo
 * retomarlo o por qué se perdió. Es la misma pregunta desde el tablero, la lista y la ficha.
 */
export async function mover(lead: Lead, etapa: string): Promise<void> {
  if (etapaDe(lead.stage) === etapa) return;
  const dicho = () => avisar(`${lead.fullName}: ${etapa}.`);
  const enviar = async (extra: { motivo?: string; seguimiento?: string } = {}) => {
    const { error } = await moverEtapa(lead.id, etapa, extra);
    if (!error) dicho();
    return error;
  };

  if (etapa === "Perdido") {
    await preguntar({
      titulo: `¿Por qué se perdió ${lead.fullName}?`,
      texto: "Con el tiempo se ve qué está fallando: el precio, la demora o a quién se le está ofreciendo.",
      aceptar: "Marcar como perdido",
      peligro: true,
      campo: { etiqueta: "Motivo", opciones: MOTIVOS },
      hacer: (motivo) => enviar({ motivo }),
    });
  } else if (etapa === "Reunión Agendada") {
    await preguntar({
      titulo: `¿Qué día es la reunión con ${lead.fullName}?`,
      aceptar: "Agendar",
      campo: { etiqueta: "Fecha", tipo: "date", valor: esDia(lead.followUpDate) && diasHasta(lead.followUpDate) >= 0 ? lead.followUpDate.slice(0, 10) : sumarDias(hoy(), 1) },
      hacer: (seguimiento) => enviar({ seguimiento }),
    });
  } else if (etapa === "Contactado" || etapa === "Cotización Enviada") {
    await preguntar({
      titulo: `¿Cuándo retomas a ${lead.fullName} si no responde?`,
      texto: "Ese día aparece entre los pendientes.",
      aceptar: "Guardar",
      campo: { etiqueta: "Fecha de seguimiento", tipo: "date", valor: sumarDias(hoy(), 3), vacio: true },
      hacer: (seguimiento) => enviar({ seguimiento }),
    });
  } else {
    const error = await enviar();
    if (error) avisar(error, "mal");
  }
}
