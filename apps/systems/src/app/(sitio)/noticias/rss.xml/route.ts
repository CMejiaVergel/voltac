import { instante } from "@voltac/core/fechas";
import { CONTACT } from "@/content/services";
import { cortaDe, direccionDe, entregar } from "@/lib/articulo/entregas";
import { publicados } from "@/lib/articulo/leer";
import { escapar } from "@/lib/articulo/texto";
import { temaDe } from "@/lib/articulo/tonos";

export const dynamic = "force-dynamic";

export async function GET() {
  const lista = await publicados();
  const dato = (nombre: string, valor: string) => `<${nombre}>${escapar(valor)}</${nombre}>`;
  const cual = (a: (typeof lista)[number]) => {
    const url = direccionDe(a);
    return [
      "<item>",
      dato("title", a.titulo),
      dato("link", url),
      `<guid isPermaLink="true">${escapar(url)}</guid>`,
      dato("description", cortaDe(a)),
      dato("pubDate", instante(a.publicado)?.toUTCString() ?? ""),
      a.tema && dato("category", temaDe(a.tema)?.nombre ?? ""),
      a.portada && `<media:content url="${escapar(new URL(a.portada, CONTACT.site).href)}" medium="image"/>`,
      "</item>",
    ].join("");
  };
  return entregar(
    `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/"><channel>${dato("title", "Noticias de Voltac Systems")}${dato("link", `${CONTACT.site}/noticias`)}<atom:link href="${CONTACT.site}/noticias/rss.xml" rel="self" type="application/rss+xml"/>${dato("description", "Equipos, normas y maneras de trabajar en planta, obra y bodega, explicados sin tecnicismos.")}${dato("language", "es-co")}${lista.map(cual).join("")}</channel></rss>`,
    "application/rss+xml",
  );
}
