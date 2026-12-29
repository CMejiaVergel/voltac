import { CONTACT } from "@/content/services";
import { escapar, type DatosFirma, type Diseno } from "./comun";

/** Lo que se escribe en el panel, vestido como correo. Tablas y estilos en cada etiqueta: es lo que entienden los programas de correo. */

const SITE_URL = CONTACT.site;
const LETRA = "font-family:Arial,Helvetica,sans-serif";
const VALE = /^(p|br|b|strong|i|em|u|s|ul|ol|li|a|div|span|h2|h3|blockquote|hr|table|tbody|thead|tr|td|th|img)$/;

/** Solo deja pasar lo que se puede escribir en el editor. Lo que se pega de otra página pierde lo demás. */
export function limpiar(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|head|title|iframe|object|embed|svg|math|form|template|noscript)\b[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/<(\/?)([a-z][a-z0-9]*)\b((?:[^>"']|"[^"]*"|'[^']*')*)>/gi, (_, cierra: string, etiqueta: string, resto: string) => {
      const e = etiqueta.toLowerCase();
      if (!VALE.test(e)) return "";
      if (cierra) return `</${e}>`;
      const valor = (n: string) => (new RegExp(`\\s${n}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i").exec(resto)?.slice(1).find((x) => x !== undefined) ?? "").trim();
      if (e === "a") {
        const href = valor("href");
        return /^(https?:|mailto:|tel:)/i.test(href) ? `<a href="${href.replace(/"/g, "&quot;")}" style="color:#0a57f5">` : "<a>";
      }
      if (e === "img") {
        const src = valor("src");
        const ancho = Math.min(600, Number(valor("width").replace(/\D/g, "")) || 0);
        return /^https:\/\//i.test(src) ? `<img src="${src.replace(/"/g, "&quot;")}" alt="${valor("alt").replace(/"/g, "&quot;")}"${ancho ? ` width="${ancho}"` : ""} style="max-width:100%;height:auto;border:0">` : "";
      }
      const alinea = /text-align\s*:\s*(center|right)/i.exec(valor("style"))?.[1];
      return `<${e}${alinea ? ` style="text-align:${alinea}"` : ""}>`;
    })
    .replace(/<(?![a-z/])/gi, "&lt;");
}

export function firmaHtml(f: DatosFirma): string {
  if (f.html.trim()) return limpiar(f.html);
  const foto = /^(https:\/\/|\/api\/uploads\/)/.test(f.foto) ? (f.foto.startsWith("/") ? SITE_URL + f.foto : f.foto) : "";
  const color = /^#[0-9a-f]{6}$/i.test(f.color) ? f.color : "#0a57f5";
  const linea = (t: string, href?: string) => t && `<div>${href ? `<a href="${escapar(href)}" style="color:#17181f;text-decoration:none">${escapar(t)}</a>` : escapar(t)}</div>`;
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="${LETRA};font-size:14px;line-height:1.45;color:#17181f"><tr>${
    foto ? `<td style="padding:0 16px 0 0;vertical-align:middle"><img src="${escapar(foto)}" width="76" height="76" alt="" style="display:block;border:0;border-radius:6px"></td>` : ""
  }<td style="vertical-align:middle"><div style="font-size:16px;font-weight:bold;color:${color}">${escapar(f.nombre)}</div>${linea(f.cargo)}${linea(f.telefono, f.telefono && `tel:${f.telefono.replace(/[^\d+]/g, "")}`)}${linea(f.correo, f.correo && `mailto:${f.correo}`)}${linea(f.web, f.web && (/^https?:/.test(f.web) ? f.web : `https://${f.web}`))}${f.nota ? `<div style="padding-top:6px;font-size:12px;color:#565d5a">${escapar(f.nota)}</div>` : ""}</td></tr></table>`;
}

export interface Partes {
  cuerpo: string;
  diseno: Diseno;
  boton: string;
  enlace: string;
  firma: DatosFirma | null;
  /** El correo al que se responde, tal como llegó. */
  cita?: { de: string; cuando: string; html: string; reenvio: boolean; asunto: string; para: string };
}

export function armar({ cuerpo, diseno, boton, enlace, firma, cita }: Partes): string {
  const texto = limpiar(cuerpo).replace(/<p>/g, '<p style="margin:0 0 14px">');
  const conBoton = diseno === "boton" && boton && /^https?:\/\//i.test(enlace);
  const llama = conBoton ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 20px"><tr><td style="background:#0a57f5;border-radius:4px"><a href="${escapar(enlace)}" style="display:inline-block;padding:13px 24px;${LETRA};font-size:16px;font-weight:bold;color:#ffffff;text-decoration:none">${escapar(boton)}</a></td></tr></table>` : "";
  const pie = firma ? `<div style="padding-top:18px">${firmaHtml(firma)}</div>` : "";
  const propio = `${texto}${llama}${pie}`;
  const vestido =
    diseno === "sencillo"
      ? `<div style="${LETRA};font-size:16px;line-height:1.5;color:#17181f">${propio}</div>`
      : `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#e9edea"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:6px"><tr><td style="background:#12132b;border-radius:6px 6px 0 0;padding:20px 28px"><img src="${SITE_URL}/Logo_fondo_oscuro.png" width="92" alt="Voltac" style="display:block;border:0"></td></tr><tr><td style="padding:28px;${LETRA};font-size:16px;line-height:1.5;color:#17181f">${propio}</td></tr></table></td></tr></table>`;
  if (!cita) return vestido;
  const cabeza = cita.reenvio
    ? `---------- Correo reenviado ----------<br>De: ${escapar(cita.de)}<br>Fecha: ${escapar(cita.cuando)}<br>Asunto: ${escapar(cita.asunto)}<br>Para: ${escapar(cita.para)}`
    : `El ${escapar(cita.cuando)}, ${escapar(cita.de)} escribió:`;
  const dentro = cita.html.replace(/<(script|title)\b[\s\S]*?<\/\1\s*>/gi, "").replace(/<\/?(html|body|head|meta|link|base)\b[^>]*>/gi, "");
  return `${vestido}<br><div style="${LETRA};font-size:13px;color:#565d5a">${cabeza}</div><blockquote style="margin:10px 0 0;padding:0 0 0 14px;border-left:2px solid #cbd3ce">${dentro}</blockquote>`;
}
