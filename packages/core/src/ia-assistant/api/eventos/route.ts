import { NextResponse } from "next/server";
import { getDB } from "../../../db";
import { anotarEnLead, ponerEnEtapa } from "../../../prospectos";
import { ESTADOS, avanza, cerrada } from "../../../prospectos/etapas";
import { crearTarea } from "../../../tareas/crear";

/**
 * Lo que el asistente de WhatsApp le cuenta al CRM.
 *
 * Es la mitad de vuelta de la integración: el panel le pide al asistente que
 * contacte a alguien, y el asistente informa por aquí de todo lo que pasa
 * después —que el prospecto respondió, que quedó reunión, que hubo que llamar a
 * una persona—. Sin esto el CRM se quedaría con la foto del día que se envió el
 * primer mensaje.
 *
 * Cada evento deja **dos rastros**: una nota en el hilo del lead, que es lo que
 * lee el equipo comercial, y un movimiento de etapa, que es lo que mueve el
 * embudo. La nota siempre se escribe; la etapa solo cuando corresponde.
 *
 * Se autentica con `api_keys` porque es código llamando a código, igual que la
 * ingesta de prospectos. No hay sesión de usuario detrás de una notificación
 * que llega mientras nadie mira la pantalla.
 */

type TipoEvento =
  | "contactado"
  | "respondio"
  | "reunion_agendada"
  | "escalado"
  | "sin_respuesta"
  /** El cliente aceptó que se le arme una propuesta comercial. */
  | "propuesta_solicitada";

interface Evento {
  crmId: number;
  tipo: TipoEvento;
  nota: string;
  datos?: Record<string, unknown>;
  at?: number;
}

/**
 * Traducción de un vocabulario al otro.
 *
 * El asistente piensa en toques y respuestas; el CRM piensa en etapas del
 * embudo. Sin etapa, no se mueve: un seguimiento o un escalamiento no hacen
 * avanzar a nadie. En las dos listas, lo que no diga «Esperando respuesta» es
 * nuestro turno.
 */
const ETAPA: Partial<Record<TipoEvento, string>> = {
  contactado: "Contactado",
  respondio: "En análisis",
  reunion_agendada: "Reunión Agendada",
  /* Aceptar una propuesta es el salto cualitativo del embudo: deja de ser
     alguien que pregunta y pasa a ser alguien que compara. */
  propuesta_solicitada: "En análisis",
};
const TIPOS: TipoEvento[] = ["contactado", "respondio", "reunion_agendada", "escalado", "sin_respuesta", "propuesta_solicitada"];

async function claveValida(req: Request, db: any): Promise<boolean> {
  const cabecera = req.headers.get("authorization") ?? "";
  if (!cabecera.startsWith("Bearer ")) return false;
  const clave = cabecera.slice(7);
  if (!clave) return false;
  const fila = await db.get("SELECT id FROM api_keys WHERE key = ?", [clave]);
  return Boolean(fila);
}

export async function POST(req: Request) {
  try {
    const db = await getDB();
    if (!(await claveValida(req, db))) {
      return NextResponse.json({ error: "401 Unauthorized" }, { status: 401 });
    }

    const evento = (await req.json()) as Evento;

    if (!evento?.crmId || !evento?.tipo || !evento?.nota) {
      return NextResponse.json(
        { error: "Faltan crmId, tipo o nota" },
        { status: 400 },
      );
    }
    if (!TIPOS.includes(evento.tipo)) {
      return NextResponse.json({ error: `Tipo desconocido: ${evento.tipo}` }, { status: 400 });
    }

    const lead = await db.get("SELECT id, fullName, stage FROM quotes WHERE id = ?", [evento.crmId]);
    if (!lead) {
      // 404 y no 500: el asistente trata los 4xx como definitivos y deja de
      // reintentar, que es justo lo que corresponde con un lead borrado.
      return NextResponse.json({ error: "Lead no encontrado" }, { status: 404 });
    }

    await anotarEnLead(evento.crmId, evento.nota, "Asistente WhatsApp");

    /*
     * Un escalamiento deja tarea, no solo una nota.
     *
     * El asistente pasa la conversación a una persona y se calla. Hasta aquí
     * eso quedaba como una nota en la ficha y un cambio de estado: informativo,
     * pero de nadie. Un prospecto esperando a que alguien retome se enfría en
     * minutos, así que es la tarea más urgente de las tres.
     */
    /*
     * La propuesta prometida se convierte en tarea, con plazo.
     *
     * El asistente le dice al cliente que se la envía; si eso no queda en
     * ninguna parte, la promesa se pierde y el que queda mal es Voltac. Las 48
     * horas son las que se le prometen: un pendiente que venciera después de
     * lo prometido dejaría el panel tranquilo mientras alguien espera.
     */
    if (evento.tipo === "propuesta_solicitada") {
      const horas = Number(evento.datos?.horasDePlazo ?? 48);
      const vence = new Date(Date.now() + horas * 3600_000).toISOString();
      await crearTarea({
        tipo: "propuesta",
        titulo: `Armar y enviar la propuesta de ${lead.fullName}`,
        detalle: evento.nota,
        quoteId: evento.crmId,
        venceEn: vence,
        datos: {
          leido:
            typeof evento.datos?.resumen === "string"
              ? { sistema: evento.datos.resumen }
              : undefined,
        },
      });
    }

    if (evento.tipo === "escalado") {
      await crearTarea({
        tipo: "escalamiento",
        titulo: `Retomar la conversación con ${lead.fullName}`,
        detalle: evento.nota,
        quoteId: evento.crmId,
        conversationId:
          typeof evento.datos?.conversationId === "string" ? evento.datos.conversationId : null,
      });
    }

    /* Una etapa avanzada no retrocede y un lead cerrado no se reabre solo. Al
       cerrado tampoco se le toca el estado: la nota ya dice que volvió a escribir. */
    const etapa = ETAPA[evento.tipo];
    const estado = evento.tipo === "contactado" ? ESTADOS[1] : ESTADOS[2];
    if (etapa && avanza(lead.stage, etapa)) await ponerEnEtapa(evento.crmId, etapa, { estado });
    else if (!cerrada(lead.stage)) await db.run("UPDATE quotes SET status = ? WHERE id = ?", [estado, evento.crmId]);

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}
