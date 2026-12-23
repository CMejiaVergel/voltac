import ical from "node-ical";
import { config } from "./config.mjs";

const HORA = 3600_000;
const colombia = (d) => new Date(d.getTime() - 5 * HORA).toISOString().slice(0, 16);

const ENLACES = [
  /https:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}/i,
  /https:\/\/teams\.(?:microsoft|live)\.com\/(?:l\/meetup-join|meet)\/[^\s<>"'\\)]+/i,
  /https:\/\/(?:[\w-]+\.)*zoom\.us\/(?:j|s|wc\/join)\/\d+[^\s<>"'\\)]*/i,
];

const valor = (v) => (v && typeof v === "object" && "val" in v ? v.val : v) ?? "";

/** El enlace de la videollamada, esté donde esté en el evento. */
export function enlaceDe(ev) {
  const texto = [ev["GOOGLE-CONFERENCE"], ev["MICROSOFT-SKYPETEAMSMEETINGURL"], ev.location, ev.url, ev.description]
    .map((v) => String(valor(v)))
    .join("\n")
    .replace(/&amp;/g, "&");
  for (const re of ENLACES) {
    const m = texto.match(re);
    if (m) return m[0];
  }
  return null;
}

/** Quita HTML y el bloque de instrucciones de conexión, que no es contexto. */
function descripcion(ev) {
  return String(valor(ev.description))
    .replace(/<[^>]+>/g, " ")
    .split(/-::~|_{10,}|\.{20,}/)[0]
    .replace(/\s+/g, " ")
    .trim();
}

/** Reuniones con videollamada entre dos momentos, con las recurrentes desplegadas. */
export function eventosDe(datos, desde, hasta) {
  const salida = [];
  for (const ev of Object.values(datos)) {
    if (ev?.type !== "VEVENT" || ev.datetype === "date") continue;
    for (const i of ical.expandRecurringEvent(ev, { from: desde, to: hasta })) {
      const e = i.event ?? ev;
      if (e.status === "CANCELLED") continue;
      const enlace = enlaceDe(e) ?? enlaceDe(ev);
      if (!enlace) continue;
      const inicio = new Date(i.start);
      const fin = i.end ? new Date(i.end) : new Date(inicio.getTime() + HORA);
      salida.push({
        // En una serie, cada fecha es su propia reunión; una cita suelta conserva su id si la mueven.
        uid: ev.rrule ? `${ev.uid}#${inicio.toISOString().slice(0, 16)}` : ev.uid,
        titulo: String(valor(e.summary)) || "Reunión sin título",
        enlace,
        inicia_en: colombia(inicio),
        duracion_min: Math.max(5, Math.round((fin - inicio) / 60_000)),
        descripcion: descripcion(e),
      });
    }
  }
  return salida;
}

/** Lee todos los calendarios. Si uno falla, falla todo: un hueco borraría reuniones del panel. */
export async function leerCalendarios() {
  const desde = new Date(Date.now() - 2 * HORA);
  const hasta = new Date(Date.now() + 45 * 24 * HORA);
  const eventos = [];
  for (const url of config.ics) {
    const r = await fetch(url, { signal: AbortSignal.timeout(30_000) }).catch(() => null);
    // La dirección es secreta: no se escribe en ningún mensaje.
    if (!r?.ok) throw new Error("No se pudo leer el calendario. Revisa CALENDARIO_ICS.");
    eventos.push(...eventosDe(ical.sync.parseICS(await r.text()), desde, hasta));
  }
  return { eventos, desde: colombia(desde), hasta: colombia(hasta) };
}
