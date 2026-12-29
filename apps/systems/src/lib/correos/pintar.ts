import { CONTACT } from "@/content/services";
import { tonoDe } from "@/lib/articulo/tonos";
import { direccionDe, type BloqueCorreo, type Correo } from "./tipos";

/**
 * Un correo, en el HTML que entienden Gmail, Outlook y el correo del celular.
 *
 * Va con tablas y estilos en cada etiqueta porque Outlook no lee otra cosa, y con letra del
 * aparato porque casi ninguno carga la del sitio. Lo usan por igual la vista previa del panel y
 * el que envía: lo que se ve antes es lo que llega.
 */
export interface Destino {
  nombre?: string;
  /** Página para dejar de recibir. Sin ella, el correo no lleva esa línea. */
  baja?: string;
  /** Por qué le llega. */
  motivo?: string;
  /** Cambia un enlace del correo por el que cuenta los clics. */
  enlace?: (url: string, n: number) => string;
  /** De dónde salen las fotos. La vista previa del panel usa las suyas; un correo necesita la dirección completa. */
  base?: string;
}

const LETRA = "font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;";
const TINTA = "#17181f";
const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** `{nombre}` por el nombre. Sin nombre, «Hola {nombre}:» queda «Hola:» y no «Hola :». */
export const conNombre = (t: string, nombre = "") => t.replace(/[ \t]?\{nombre\}/g, (m) => (nombre ? m.replace("{nombre}", nombre) : ""));

/** Las fotos propias pasan por el optimizador: más livianas, y en un formato que ese programa de correo sepa abrir. */
const fotoDe = (url: string, base: string) => (/^\/(?!\/)/.test(url) ? `${base}/_next/image?url=${encodeURIComponent(url)}&w=1280&q=75` : direccionDe(url));

const EN_LINEA = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;

/** Todos los enlaces del correo, en orden. Es la lista contra la que se resuelve un clic: nunca se redirige a otra parte. */
export function enlacesDe(c: Correo): string[] {
  const lista: string[] = [];
  for (const b of c.bloques) {
    if (b.tipo === "texto") for (const m of (b.texto ?? "").matchAll(EN_LINEA)) if (m[3]) lista.push(direccionDe(m[3]));
    if (b.tipo === "imagen" || b.tipo === "boton" || b.tipo === "articulo") lista.push(direccionDe(b.url));
  }
  return [...new Set(lista.filter((u) => /^https?:/.test(u)))];
}

export function pintar(c: Correo, d: Destino = {}): { asunto: string; html: string; texto: string } {
  const tono = tonoDe(c.tono);
  const base = d.base ?? CONTACT.site;
  const lista = enlacesDe(c);
  const con = (t: string) => conNombre(t, d.nombre?.trim().split(/\s+/)[0]);
  const ir = (url: string | undefined) => {
    const u = direccionDe(url);
    const n = lista.indexOf(u);
    return esc(n >= 0 && d.enlace ? d.enlace(u, n) : u);
  };
  const enLinea = (t: string) => {
    let sale = "";
    let desde = 0;
    for (const m of t.matchAll(EN_LINEA)) {
      sale += esc(t.slice(desde, m.index));
      sale += m[1] ? `<strong>${esc(m[1])}</strong>` : direccionDe(m[3]) ? `<a href="${ir(m[3])}" style="color:#0a48cc;text-decoration:underline">${esc(m[2])}</a>` : esc(m[2]);
      desde = m.index + m[0].length;
    }
    return (sale + esc(t.slice(desde))).replace(/\n/g, "<br>");
  };
  const fila = (dentro: string, relleno = "0 36px 20px") => `<tr><td class="lado" style="padding:${relleno};${LETRA}font-size:16px;line-height:1.55;color:${TINTA}">${dentro}</td></tr>`;
  const boton = (texto: string, url: string | undefined) =>
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#12132b" style="background:#12132b;border-radius:4px"><a href="${ir(url)}" style="display:inline-block;padding:14px 26px;${LETRA}font-size:16px;font-weight:600;color:#ffffff;text-decoration:none">${esc(texto)}</a></td></tr></table>`;
  const foto = (b: BloqueCorreo) => {
    const img = `<img src="${esc(fotoDe(b.imagen!, base))}" alt="${esc(b.alt ?? "")}" width="528" style="display:block;width:100%;max-width:528px;height:auto;border:0">`;
    return direccionDe(b.url) ? `<a href="${ir(b.url)}">${img}</a>` : img;
  };

  const uno = (b: BloqueCorreo): string => {
    switch (b.tipo) {
      case "titulo":
        return fila(`<h2 style="margin:0;font-size:22px;line-height:1.25;font-weight:700;color:${TINTA}">${esc(con(b.texto ?? ""))}</h2>`, "14px 36px 10px");
      case "texto":
        return con(b.texto ?? "").split(/\n{2,}/).filter((p) => p.trim()).map((p) => fila(`<p style="margin:0">${enLinea(p.trim())}</p>`, "0 36px 16px")).join("");
      case "imagen":
        return b.imagen ? fila(foto(b), "4px 36px 22px") : "";
      case "boton":
        return b.texto ? fila(boton(con(b.texto), b.url), "6px 36px 26px") : "";
      case "articulo":
        return b.titulo
          ? fila(
              `${b.imagen ? `<div style="padding-bottom:14px">${foto(b)}</div>` : ""}<a href="${ir(b.url)}" style="font-size:20px;line-height:1.28;font-weight:700;color:${TINTA};text-decoration:none">${esc(b.titulo)}</a>${b.texto ? `<p style="margin:8px 0 0">${esc(b.texto)}</p>` : ""}<p style="margin:10px 0 0"><a href="${ir(b.url)}" style="color:#0a48cc;font-weight:600;text-decoration:underline">Leer el artículo</a></p>`,
              "6px 36px 28px",
            )
          : "";
      case "linea":
        return fila(`<div style="height:1px;line-height:1px;font-size:1px;background:#d9dfdb">&nbsp;</div>`, "8px 36px 26px");
    }
  };

  const logo = `${base}/${tono.oscuro ? "Logo_fondo_oscuro.png" : "Logo_fondo_claro.png"}`;
  const asunto = con(c.asunto).replace(/[\r\n]+/g, " ").trim();
  const pie = [
    d.motivo && esc(d.motivo),
    d.baja && `<a href="${esc(d.baja)}" style="color:#4a5250;text-decoration:underline">Dejar de recibir estos correos</a>`,
    `${CONTACT.legalName}, NIT ${CONTACT.nit}. ${esc(CONTACT.address)}, Colombia. <a href="${CONTACT.site}/politica-de-privacidad" style="color:#4a5250;text-decoration:underline">Política de tratamiento de datos</a>`,
  ].filter(Boolean);

  const html = `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${esc(asunto)}</title>
<style>@media (max-width:620px){.hoja{width:100%!important}.lado{padding-left:22px!important;padding-right:22px!important}.titular{font-size:28px!important}}</style></head>
<body style="margin:0;padding:0;background:#e9eeeb">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(con(c.previo))}${"&#8199;&#65279;".repeat(40)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#e9eeeb"><tr><td align="center" style="padding:24px 0">
<table role="presentation" class="hoja" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:100%;background:#ffffff">
<tr><td class="lado" bgcolor="${tono.fondo}" style="background:${tono.fondo};padding:28px 36px 34px"><a href="${CONTACT.site}"><img src="${logo}" alt="Voltac" width="112" style="display:block;border:0;width:112px;height:auto"></a><h1 class="titular" style="margin:26px 0 0;${LETRA}font-size:34px;line-height:1.12;font-weight:700;color:${tono.tinta}">${esc(con(c.titular))}</h1></td></tr>
<tr><td style="height:30px;line-height:30px;font-size:1px">&nbsp;</td></tr>
${c.bloques.map(uno).join("\n")}
<tr><td style="height:12px;line-height:12px;font-size:1px">&nbsp;</td></tr>
<tr><td class="lado" bgcolor="#f3f5f4" style="background:#f3f5f4;padding:22px 36px 26px;${LETRA}font-size:13px;line-height:1.55;color:#4a5250">${pie.map((p) => `<p style="margin:0 0 8px">${p}</p>`).join("")}</td></tr>
</table></td></tr></table></body></html>`;

  const plano = (t: string) => con(t).replace(EN_LINEA, (_m, negrita, dice, url) => negrita ?? `${dice} (${direccionDe(url)})`);
  const texto = [
    con(c.titular),
    ...c.bloques.map((b) => {
      const url = direccionDe(b.url);
      if (b.tipo === "titulo" || b.tipo === "texto") return plano(b.texto ?? "");
      if (b.tipo === "boton") return `${con(b.texto ?? "")}: ${url}`;
      if (b.tipo === "articulo") return [b.titulo, b.texto, url].filter(Boolean).join("\n");
      return b.tipo === "imagen" ? url : "";
    }),
    [d.motivo, d.baja && `Dejar de recibir estos correos: ${d.baja}`, `${CONTACT.legalName}, ${CONTACT.address}, Colombia`].filter(Boolean).join("\n"),
  ].filter(Boolean).join("\n\n");

  return { asunto, html, texto };
}
