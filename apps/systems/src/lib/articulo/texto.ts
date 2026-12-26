/** Lo que se le hace al texto de un artículo, en el panel, en el servidor y en la página. */

const RARAS: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
export const escapar = (t: string) => t.replace(/[&<>"]/g, (c) => RARAS[c]);
export const desescapar = (t: string) =>
  t.replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, c: string) => ({ amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " " })[c] ?? "");

/** Direcciones que se pueden poner en un enlace. Cualquier otra se deja como texto. */
export const enlaceBueno = (u: string) => /^(https?:\/\/|mailto:|tel:|\/(?!\/)|#)/i.test(u.trim());
const afuera = (u: string) => (/^https?:/i.test(u) ? ' target="_blank" rel="noopener noreferrer"' : "");

/** En los bloques se escribe con dos señas: **negrilla** y [texto](https://…). */
export function enLinea(t: string): string {
  return escapar(t)
    .replace(/\[([^\]]+)\]\(([^()\s]+(?:\([^()\s]*\)[^()\s]*)*)\)/g, (todo, texto: string, url: string) =>
      enlaceBueno(desescapar(url)) ? `<a href="${url}"${afuera(url)}>${texto}</a>` : todo,
    )
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
}

/** Un renglón en blanco separa párrafos. */
export const parrafos = (t: string) =>
  t
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${enLinea(p).replace(/\n/g, "<br>")}</p>`)
    .join("");

/** El mismo texto, sin las señas ni etiquetas. */
export const plano = (t: string) => t.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/\*\*([^*]+)\*\*/g, "$1");
export const sinHtml = (html: string) =>
  desescapar(html.replace(/<\/(p|h[1-6]|li|td|th|tr|figcaption|caption|blockquote|dt|dd)>|<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, ""))
    .replace(/\s+/g, " ")
    .trim();

export const palabras = (t: string) => t.split(/\s+/).filter(Boolean).length;

/** A 200 palabras por minuto, que es como se lee en un celular. */
export const minutosDe = (t: string) => Math.max(1, Math.round(palabras(t) / 200));

export const ancla = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
