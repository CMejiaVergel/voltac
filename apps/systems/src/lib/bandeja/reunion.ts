import { plataformaDe } from "@voltac/core/meetings/tipos";
import type { ReunionDelCorreo } from "./comun";

/** Encuentra en un correo la invitación a una llamada: el enlace, y la hora si viene un archivo de calendario. */

const ENLACES = /https:\/\/(?:meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}|(?:[\w-]+\.)?zoom\.us\/(?:j|my|w)\/[^\s"'<>\\)]+|teams\.(?:microsoft|live)\.com\/(?:l\/meetup-join|meet)\/[^\s"'<>\\)]+)/i;

export function enlaceDeReunion(texto: string): string {
  const e = ENLACES.exec(texto.replace(/&amp;/g, "&"))?.[0] ?? "";
  return e && plataformaDe(e) ? e : "";
}

/** Una hora escrita en otra zona, a la de Colombia. */
function aColombia(valor: string, zona: string): { dia: string; hora: string } | null {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/.exec(valor.trim());
  if (!m || !m[4]) return null;
  let ms = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  if (!m[7]) {
    let corrido = 5 * 3_600_000;
    try {
      // Cuánto le lleva esa zona a la hora universal ese día.
      const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: zona, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
      corrido = ms - Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
    } catch {
      // Zona desconocida: se toma como hora de Colombia, que es lo usual aquí.
    }
    ms += corrido;
  }
  const c = new Date(ms - 5 * 3_600_000).toISOString();
  return { dia: c.slice(0, 10), hora: c.slice(11, 16) };
}

export function leerCalendario(ics: string): { titulo: string; enlace: string; dia: string; hora: string; minutos: number; cancelada: boolean } | null {
  const lineas = ics.replace(/\r?\n[ \t]/g, "").split(/\r?\n/);
  const desde = lineas.findIndex((l) => l.trim() === "BEGIN:VEVENT");
  if (desde < 0) return null;
  const evento = lineas.slice(desde, lineas.findIndex((l, i) => i > desde && l.trim() === "END:VEVENT"));
  const campo = (nombre: string) => {
    const l = evento.find((x) => new RegExp(`^${nombre}[;:]`, "i").test(x)) ?? "";
    const i = l.search(/:(?=(?:[^"]*"[^"]*")*[^"]*$)/);
    return { valor: l.slice(i + 1).trim(), zona: /TZID="?([^":;]+)/i.exec(l.slice(0, i))?.[1] ?? "America/Bogota" };
  };
  const inicio = campo("DTSTART");
  const cuando = aColombia(inicio.valor, inicio.zona);
  if (!cuando) return null;
  const fin = campo("DTEND");
  const final = aColombia(fin.valor, fin.zona);
  const minutos = final ? (Date.parse(`${final.dia}T${final.hora}Z`) - Date.parse(`${cuando.dia}T${cuando.hora}Z`)) / 60_000 : 60;
  return {
    titulo: campo("SUMMARY").valor.replace(/\\([,;\\])/g, "$1").replace(/\\n/gi, " "),
    enlace: enlaceDeReunion(evento.join("\n").replace(/\\([,;])/g, "$1")),
    ...cuando,
    minutos: minutos > 0 && minutos <= 720 ? minutos : 60,
    cancelada: /^METHOD:CANCEL/im.test(ics) || /CANCELLED/i.test(campo("STATUS").valor),
  };
}

export function reunionDe(html: string, calendario: string | null, asunto: string): ReunionDelCorreo | null {
  const c = calendario ? leerCalendario(calendario) : null;
  if (c?.cancelada) return null;
  const enlace = c?.enlace || enlaceDeReunion(html);
  if (!enlace) return null;
  return { titulo: c?.titulo || asunto.replace(/^((re|fw|fwd|rv|invitación|invitation)\s*:\s*)+/i, "").slice(0, 160) || "Reunión", enlace, dia: c?.dia ?? "", hora: c?.hora ?? "", minutos: c?.minutos ?? 60, estado: "preguntar" };
}
