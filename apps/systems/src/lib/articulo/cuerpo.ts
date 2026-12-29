import { aSeccion, bloqueDe, filas, ordenar, rejilla, texto, type Datos } from "./bloques";
import { ancla, desescapar, enlaceBueno, plano, sinHtml } from "./texto";
import { videoPropio } from "./video";

/** El cuerpo de un artículo: leerlo, limpiarlo y sacarle el índice, las preguntas y el texto. */
export type Parte = { html: string } | { tipo: string; datos: Datos };

const SECCION = /<section\b([^>]*)>([\s\S]*?)<\/section>/g;
const atributo = (atrs: string, nombre: string) => desescapar(new RegExp(`${nombre}="([^"]*)"`).exec(atrs)?.[1] ?? "");

function datosDe(atrs: string): { tipo: string; datos: Datos } | null {
  const tipo = atributo(atrs, "data-bloque");
  try {
    const datos = ordenar(tipo, JSON.parse(atributo(atrs, "data-datos")));
    return datos && { tipo, datos };
  } catch {
    return null;
  }
}

/** Texto corrido y bloques, en su orden. */
export function partes(cuerpo: string): Parte[] {
  const sale: Parte[] = [];
  const texto = (html: string) => {
    if (sinHtml(html) || /<(img|hr)\b/i.test(html)) sale.push({ html });
  };
  let desde = 0;
  for (const m of cuerpo.matchAll(SECCION)) {
    texto(cuerpo.slice(desde, m.index));
    desde = m.index + m[0].length;
    const b = datosDe(m[1]);
    if (b) sale.push(b);
    else texto(m[2]);
  }
  texto(cuerpo.slice(desde));
  return sale;
}

/* ── Limpiar ──────────────────────────────────────────────────────── */

const PERMITIDAS: Record<string, string[]> = {
  p: ["style"], h2: ["style"], h3: ["style"], h4: ["style"], strong: [], b: [], em: [], i: [], u: [], s: [], sub: [], sup: [], code: [], pre: [],
  a: ["href"], ul: [], ol: ["start"], li: [], blockquote: [], br: [], hr: [], img: ["src", "alt"],
  table: [], thead: [], tbody: [], tr: [], th: [], td: [], figure: [], figcaption: [], caption: [],
};
const ETIQUETA = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b((?:"[^"]*"|'[^']*'|[^'">])*)>/g;
const VALE: Record<string, (v: string) => boolean> = {
  href: enlaceBueno,
  src: (v) => /^(https:\/\/|\/(?!\/))/i.test(v),
  style: (v) => /^\s*text-align:\s*(left|center|right)\s*;?\s*$/i.test(v),
  start: (v) => /^\d+$/.test(v),
  alt: () => true,
};

/**
 * Quita todo lo que no sea formato de texto: guiones, estilos y marcos que vengan pegados de otra
 * parte. El título de la página es el principal, así que un título pegado baja a subtítulo.
 */
function soloTexto(html: string): string {
  return html
    .replace(/<(script|style|iframe|object|template|svg|math|noscript)\b[\s\S]*?(<\/\1>|$)/gi, "")
    .replace(ETIQUETA, (_todo, cierra: string, nombre: string | undefined, atrs: string) => {
      if (!nombre) return "";
      const n = nombre.toLowerCase() === "h1" ? "h2" : nombre.toLowerCase();
      if (!Object.hasOwn(PERMITIDAS, n)) return "";
      if (cierra) return `</${n}>`;
      let sale = "";
      for (const [, clave, a, b] of atrs.matchAll(/([a-zA-Z-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
        const k = clave.toLowerCase();
        const v = a ?? b ?? "";
        if (PERMITIDAS[n].includes(k) && VALE[k](desescapar(v))) sale += ` ${k}="${v.replace(/"/g, "&quot;")}"`;
      }
      if (n === "a" && / href="https?:/i.test(sale)) sale += ' target="_blank" rel="noopener noreferrer"';
      return `<${n}${sale}>`;
    });
}

/** El cuerpo como se guarda: texto limpio, y cada bloque armado otra vez desde sus datos. */
export function limpiarCuerpo(cuerpo: string): string {
  return partes(cuerpo)
    .map((p) => ("html" in p ? soloTexto(p.html).replace(/^(\s*<p[^>]*>(\s|&nbsp;|<br>)*<\/p>)+|(<p[^>]*>(\s|&nbsp;|<br>)*<\/p>\s*)+$/g, "") : aSeccion(p.tipo, p.datos)))
    .join("");
}

/* ── Leer ─────────────────────────────────────────────────────────── */

/** Los videos propios de un artículo, para contárselos a los buscadores. */
export const videosDe = (cuerpo: string) =>
  partes(cuerpo).flatMap((p) => {
    if (!("tipo" in p) || p.tipo !== "video") return [];
    const v = { url: texto(p.datos, "url"), titulo: texto(p.datos, "titulo"), texto: texto(p.datos, "texto"), portada: texto(p.datos, "portada"), dura: texto(p.datos, "dura") };
    return videoPropio(v.url) ? [v] : [];
  });

export interface Entrada {
  id: string;
  texto: string;
}

/** Los subtítulos con su ancla, y el índice que sale de ellos. */
export function conIndice(lista: Parte[]): { partes: (Parte & { id?: string })[]; indice: Entrada[] } {
  const indice: Entrada[] = [];
  const nueva = (titulo: string) => {
    const base = ancla(titulo) || "parte";
    let id = base;
    for (let n = 2; indice.some((e) => e.id === id); n++) id = `${base}-${n}`;
    indice.push({ id, texto: titulo });
    return id;
  };
  const sale = lista.map((p) => {
    if ("html" in p) return { html: p.html.replace(/<h2\b([^>]*)>([\s\S]*?)<\/h2>/g, (_, atrs: string, dentro: string) => (sinHtml(dentro) ? `<h2${atrs} id="${nueva(sinHtml(dentro))}">${dentro}</h2>` : "")) };
    if (p.tipo === "preguntas") return { ...p, id: nueva("Preguntas frecuentes") };
    if (p.tipo === "quantycs") return { ...p, id: nueva(plano(texto(p.datos, "titulo"))) };
    return p;
  });
  return { partes: sale, indice };
}

export const preguntasDe = (lista: Parte[]) =>
  lista.flatMap((p) => ("tipo" in p && p.tipo === "preguntas" ? filas(p.datos, "preguntas").map((f) => ({ pregunta: plano(texto(f, "p")), respuesta: plano(texto(f, "r")) })) : []));

/** Todo lo que se lee, para contar palabras. La tabla de símbolos se consulta, no se lee. */
export const textoDe = (cuerpo: string) => sinHtml(cuerpo.replace(/<section data-bloque="simbologia"[\s\S]*?<\/section>/g, " ").replace(/<section\b[^>]*>/g, " ").replace(/<\/section>/g, " "));

/** El primer párrafo, para la lista cuando el artículo no tiene respuesta corta. */
export function comienzo(cuerpo: string, largo = 180): string {
  const p = sinHtml(/<p\b[^>]*>([\s\S]*?)<\/p>/.exec(cuerpo)?.[1] ?? cuerpo);
  return p.length > largo ? `${p.slice(0, largo).replace(/\s+\S*$/, "")}…` : p;
}

/** El artículo en Markdown, para los asistentes que prefieren texto. */
export function aMarkdown(cuerpo: string): string {
  const enTexto = (html: string) =>
    desescapar(
      html
        .replace(/<br>/g, "\n")
        .replace(/<(strong|b)>([\s\S]*?)<\/\1>/g, "**$2**")
        .replace(/<(em|i)>([\s\S]*?)<\/\1>/g, "*$2*")
        .replace(/<img\b[^>]*alt="([^"]*)"[^>]*>/g, "[Foto: $1]")
        .replace(/<a\b[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g, "[$2]($1)")
        .replace(/<h2\b[^>]*>([\s\S]*?)<\/h2>/g, "\n## $1\n\n")
        .replace(/<h[34]\b[^>]*>([\s\S]*?)<\/h[34]>/g, "\n### $1\n\n")
        .replace(/<ol\b[^>]*>([\s\S]*?)<\/ol>/g, (_, dentro: string) => {
          let n = 0;
          return `${dentro.replace(/<li\b[^>]*>/g, () => `\n${++n}. `)}\n\n`;
        })
        .replace(/<li\b[^>]*>/g, "\n- ")
        .replace(/<\/(p|ul|blockquote|figure|figcaption)>/g, "\n\n")
        .replace(/<[^>]+>/g, ""),
    );
  const celda = (t: string) => plano(t).replace(/\|/g, "/").replace(/\n/g, " ");
  return partes(cuerpo)
    .map((p) => {
      if ("html" in p) return enTexto(p.html);
      if (p.tipo === "tabla" || p.tipo === "grafica") {
        const [cabeza, ...resto] = rejilla(p.datos);
        if (!cabeza) return "";
        const renglon = (f: string[]) => `| ${f.map(celda).join(" | ")} |`;
        return [texto(p.datos, "titulo") && `**${plano(texto(p.datos, "titulo"))}**\n`, renglon(cabeza), `|${cabeza.map(() => " --- ").join("|")}|`, ...resto.map(renglon)].filter(Boolean).join("\n");
      }
      return enTexto(bloqueDe(p.tipo)?.html(p.datos) ?? "");
    })
    .join("\n\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
