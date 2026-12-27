import { aSeccion } from "@/lib/articulo/bloques";
import { aligerar } from "@voltac/core/foto";

/** Sube una foto y devuelve su dirección en la página. */
export async function subirFoto(foto: File, para: "texto" | "portada" = "texto"): Promise<string> {
  const datos = new FormData();
  datos.set("file", await aligerar(foto, para === "portada" ? 1920 : 1400));
  datos.set("para", para);
  const res = await fetch("/api/upload-news-image", { method: "POST", body: datos });
  const r = await res.json().catch(() => ({}));
  if (!r.url) throw new Error(r.error ?? "No se pudo subir la foto.");
  return r.url;
}

const celdas = (t: HTMLTableElement) => [...t.rows].map((r) => [...r.cells].map((c) => (c.textContent ?? "").replace(/\s+/g, " ").trim()));

/** Un pedazo de Excel o de Word, en renglones y columnas. Nada, si lo copiado no era una tabla. */
export function tablaPegada(datos: DataTransfer): string[][] | null {
  const tabla = /<table/i.test(datos.getData("text/html")) && new DOMParser().parseFromString(datos.getData("text/html"), "text/html").querySelector("table");
  const filas = tabla ? celdas(tabla) : datos.getData("text/plain").replace(/\r/g, "").replace(/\n$/, "").split("\n").map((r) => r.split("\t"));
  return filas.length > 1 || filas[0].length > 1 ? filas : null;
}

/**
 * Lo que llega pegado de Word, de Google Docs o de otra página, con la forma de aquí: los títulos
 * grandes bajan a subtítulo, las listas de Word vuelven a ser listas y las tablas quedan como
 * bloque. Las fotos ajenas no pasan: apuntan a otro sitio y un día dejan de verse.
 */
export function arreglarPegado(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const todo = doc.body;
  todo.querySelectorAll("style, script, meta, link, title").forEach((e) => e.remove());
  // Google Docs envuelve todo en una negrilla que no lo es.
  todo.querySelectorAll('b[id^="docs-internal-guid"]').forEach((b) => b.replaceWith(...b.childNodes));

  let lista: HTMLElement | null = null;
  todo.querySelectorAll<HTMLElement>('p[class*="MsoList"]').forEach((p) => {
    const marca = p.querySelector('[style*="mso-list"]');
    const nombre = /^\s*\(?\w{1,3}[.)]/.test(marca?.textContent ?? "") ? "ol" : "ul";
    marca?.remove();
    if (!lista || p.previousElementSibling !== lista || lista.localName !== nombre) {
      lista = doc.createElement(nombre);
      p.before(lista);
    }
    const punto = doc.createElement("li");
    punto.append(...p.childNodes);
    lista.append(punto);
    p.remove();
  });

  todo.querySelectorAll("table").forEach((t) => {
    const filas = celdas(t);
    if (filas.length < 2 || filas[0].length < 2) return;
    const caja = doc.createElement("div");
    caja.innerHTML = aSeccion("tabla", { titulo: "", filas, fuente: "" });
    t.replaceWith(caja.firstElementChild!);
  });
  todo.querySelectorAll("h1, h4, h5, h6").forEach((h) => {
    const n = doc.createElement(h.localName === "h1" ? "h2" : "h3");
    n.append(...h.childNodes);
    h.replaceWith(n);
  });
  todo.querySelectorAll("img").forEach((i) => {
    if (!i.getAttribute("src")?.startsWith("/api/uploads/")) i.remove();
  });
  return todo.innerHTML;
}
