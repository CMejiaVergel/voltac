import { fechaLarga } from "@/content/fechas";
import { CONTACT } from "@/content/services";
import { aMarkdown, comienzo } from "./cuerpo";
import type { Articulo } from "./leer";
import { plano } from "./texto";

/** Los artículos en los formatos que leen las máquinas: Markdown, RSS y `llms.txt`. */
export const direccionDe = (a: Articulo) => `${CONTACT.site}/noticias/${a.slug}`;
export const cortaDe = (a: Articulo) => plano(a.resumen) || a.descripcion || comienzo(a.cuerpo);

export function enMarkdown(a: Articulo): string {
  return [
    `# ${a.titulo}`,
    a.resumen && `> ${a.resumen.trim().replace(/\n+/g, "\n> ")}`,
    `Publicado por Voltac Systems el ${fechaLarga(a.publicado)}${a.actualizado ? `. Actualizado el ${fechaLarga(a.actualizado)}` : ""}.`,
    aMarkdown(a.cuerpo),
    a.fuentes.length > 0 && `## Fuentes\n\n${a.fuentes.map((f) => `- ${f}`).join("\n")}`,
    `---\n\nArtículo original: ${direccionDe(a)}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

/** Respuesta de texto que se puede guardar un rato, pero que nota enseguida un cambio. */
export const entregar = (cuerpo: string, tipo: string, mas: Record<string, string> = {}) =>
  new Response(cuerpo, { headers: { "Content-Type": `${tipo}; charset=utf-8`, "Cache-Control": "public, max-age=300", ...mas } });
