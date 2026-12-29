import { CODIGOS, GRUPOS, LETRAS, PDF, TOTAL } from "@/content/simbologia";
import { TEMAS } from "./tonos";
import { PIEZAS, piezaDe } from "./piezas";
import { enLinea, enlaceBueno, escapar, parrafos, plano } from "./texto";
import { claveYoutube, videoPropio } from "./video";

/**
 * Los bloques de un artículo: todo lo que no es texto corrido.
 *
 * Cada uno se llena en un formulario del panel y se guarda dentro del cuerpo como una sección
 * de HTML sencillo, con sus datos en un atributo. Así el cuerpo se puede leer solo, sin la
 * página, y la página lo dibuja a su manera con los mismos datos.
 *
 * Este archivo dice qué se pide en cada formulario (`campos`), qué falta para que sirva
 * (`falta`) y cómo queda en HTML (`html`). Lo usan el panel, el servidor y la página.
 */
export type Fila = Record<string, string>;
export type Rejilla = string[][];
export type Datos = Record<string, string | Fila[] | Rejilla>;

export interface CampoBloque {
  clave: string;
  rotulo: string;
  tipo: "renglon" | "parrafo" | "opcion" | "filas" | "rejilla" | "foto" | "pieza";
  ayuda?: string;
  ejemplo?: string;
  opciones?: [valor: string, nombre: string][];
  /** En `filas`, lo que lleva cada una. */
  campos?: CampoBloque[];
  agregar?: string;
  maximo?: number;
}

export interface Bloque {
  nombre: string;
  /** Para qué sirve, en la lista donde se escoge. */
  para: string;
  grupo: "Explicar" | "Mostrar" | "Cerrar";
  campos: CampoBloque[];
  nuevo: () => Datos;
  falta: (d: Datos) => string | null;
  html: (d: Datos) => string;
}

export const DOS_SENAS = "Para negrilla, **así**. Para un enlace, [texto](https://…).";

export const texto = (d: Datos | Fila, clave: string) => (typeof d[clave] === "string" ? (d[clave] as string).trim() : "");
export const filas = (d: Datos, clave: string): Fila[] =>
  Array.isArray(d[clave]) ? (d[clave] as Fila[]).filter((f) => f && !Array.isArray(f) && Object.values(f).some((v) => typeof v === "string" && v.trim())) : [];
/** La rejilla sin los renglones y las columnas que quedaron en blanco. */
export function rejilla(d: Datos, clave = "filas"): Rejilla {
  const r = Array.isArray(d[clave]) ? (d[clave] as Rejilla).filter(Array.isArray).map((f) => f.map((c) => String(c ?? "").trim())) : [];
  const con = r.filter((f) => f.some(Boolean));
  const ancho = Math.max(0, ...con.map((f) => f.findLastIndex(Boolean) + 1));
  return con.map((f) => Array.from({ length: ancho }, (_, i) => f[i] ?? ""));
}
/** «1.234,5» y «1234.5» son el mismo número. */
export function numero(t: string): number {
  const limpio = t.replace(/[^\d.,-]/g, "");
  const n = /,\d{1,2}$|,\d+$/.test(limpio) && !/,\d{3}(,|$)/.test(limpio) ? limpio.replace(/\./g, "").replace(",", ".") : limpio.replace(/[.,](?=\d{3}(\D|$))/g, "").replace(",", ".");
  return n ? Number(n) : NaN;
}

const titulo = (d: Datos, nivel: "h2" | "h3" | "p" = "p") => (texto(d, "titulo") ? (nivel === "p" ? `<p><strong>${enLinea(texto(d, "titulo"))}</strong></p>` : `<${nivel}>${enLinea(texto(d, "titulo"))}</${nivel}>`) : "");
const fuente = (d: Datos) => (texto(d, "fuente") ? `<p>Fuente: ${enLinea(texto(d, "fuente"))}</p>` : "");

function tabla(d: Datos): string {
  const [cabeza, ...resto] = rejilla(d);
  if (!cabeza) return "";
  return `<table>${texto(d, "titulo") ? `<caption>${enLinea(texto(d, "titulo"))}</caption>` : ""}<thead><tr>${cabeza.map((c) => `<th>${enLinea(c)}</th>`).join("")}</tr></thead><tbody>${resto
    .map((f) => `<tr>${f.map((c) => `<td>${enLinea(c)}</td>`).join("")}</tr>`)
    .join("")}</tbody></table>${fuente(d)}`;
}

const TITULO: CampoBloque = { clave: "titulo", rotulo: "Título", tipo: "renglon" };
const FUENTE: CampoBloque = { clave: "fuente", rotulo: "Fuente", tipo: "renglon", ejemplo: "[Ministerio del Trabajo](https://…), 2025", ayuda: "De dónde sale el dato. Con su enlace se ve más serio y ayuda en Google." };

export const BLOQUES = {
  nota: {
    nombre: "Recuadro",
    para: "Un dato, una advertencia o un ejemplo, al lado del texto.",
    grupo: "Explicar",
    campos: [
      { clave: "clase", rotulo: "Qué es", tipo: "opcion", opciones: [["dato", "Dato"], ["ojo", "Ojo"], ["ejemplo", "Ejemplo"]] },
      { ...TITULO, ejemplo: "El nivel bajo es lo más peligroso" },
      { clave: "texto", rotulo: "Texto", tipo: "parrafo", ayuda: DOS_SENAS },
    ],
    nuevo: () => ({ clase: "dato", titulo: "", texto: "" }),
    falta: (d) => (texto(d, "texto") ? null : "Falta el texto."),
    html: (d) => titulo(d) + parrafos(texto(d, "texto")),
  },
  pasos: {
    nombre: "Pasos",
    para: "Cómo se hace algo, en orden.",
    grupo: "Explicar",
    campos: [
      TITULO,
      { clave: "pasos", rotulo: "Pasos", tipo: "filas", agregar: "Agregar paso", maximo: 9, campos: [{ clave: "titulo", rotulo: "Qué se hace", tipo: "renglon" }, { clave: "texto", rotulo: "Cómo", tipo: "parrafo" }] },
    ],
    nuevo: () => ({ titulo: "", pasos: [{ titulo: "", texto: "" }, { titulo: "", texto: "" }, { titulo: "", texto: "" }] }),
    falta: (d) => (filas(d, "pasos").length >= 2 ? null : "Pon al menos dos pasos."),
    html: (d) => `${titulo(d)}<ol>${filas(d, "pasos").map((p) => `<li><strong>${enLinea(texto(p, "titulo"))}</strong> ${enLinea(texto(p, "texto"))}</li>`).join("")}</ol>`,
  },
  linea: {
    nombre: "Línea de tiempo",
    para: "Fechas: lo que ya pasó y lo que viene.",
    grupo: "Explicar",
    campos: [
      TITULO,
      {
        clave: "fechas",
        rotulo: "Fechas",
        tipo: "filas",
        agregar: "Agregar fecha",
        maximo: 10,
        campos: [
          { clave: "cuando", rotulo: "Cuándo", tipo: "renglon", ejemplo: "25 de septiembre de 2027" },
          { clave: "titulo", rotulo: "Qué pasa", tipo: "renglon" },
          { clave: "texto", rotulo: "Detalle", tipo: "parrafo" },
          { clave: "clase", rotulo: "Se ve como", tipo: "opcion", opciones: [["", "Una más"], ["clave", "La importante"]] },
        ],
      },
    ],
    nuevo: () => ({ titulo: "", fechas: [{ cuando: "", titulo: "", texto: "", clase: "" }, { cuando: "", titulo: "", texto: "", clase: "" }] }),
    falta: (d) => (filas(d, "fechas").length >= 2 ? null : "Pon al menos dos fechas."),
    html: (d) => `${titulo(d)}<ol>${filas(d, "fechas").map((f) => `<li><strong>${enLinea(texto(f, "cuando"))}: ${enLinea(texto(f, "titulo"))}.</strong> ${enLinea(texto(f, "texto"))}</li>`).join("")}</ol>`,
  },
  lista: {
    nombre: "Lista para chequear",
    para: "El lector la va marcando y queda guardada en su celular.",
    grupo: "Explicar",
    campos: [
      { ...TITULO, ejemplo: "Lo que debe tener el informe" },
      { clave: "cosas", rotulo: "Cosas", tipo: "filas", agregar: "Agregar", maximo: 20, campos: [{ clave: "titulo", rotulo: "Qué", tipo: "renglon" }, { clave: "texto", rotulo: "Detalle, si hace falta", tipo: "renglon" }] },
    ],
    nuevo: () => ({ titulo: "", cosas: [{ titulo: "", texto: "" }, { titulo: "", texto: "" }, { titulo: "", texto: "" }] }),
    falta: (d) => (filas(d, "cosas").length >= 2 ? null : "Pon al menos dos cosas."),
    html: (d) => `${titulo(d)}<ul>${filas(d, "cosas").map((c) => `<li><strong>${enLinea(texto(c, "titulo"))}</strong>${texto(c, "texto") ? `. ${enLinea(texto(c, "texto"))}` : ""}</li>`).join("")}</ul>`,
  },
  formula: {
    nombre: "Fórmula",
    para: "Una cuenta corta, explicada.",
    grupo: "Explicar",
    campos: [
      { clave: "formula", rotulo: "Fórmula", tipo: "renglon", ejemplo: "Días = avance que falta ÷ avance por día" },
      { clave: "texto", rotulo: "Qué quiere decir", tipo: "parrafo", ayuda: DOS_SENAS },
    ],
    nuevo: () => ({ formula: "", texto: "" }),
    falta: (d) => (texto(d, "formula") ? null : "Falta la fórmula."),
    html: (d) => `<p><strong>${enLinea(texto(d, "formula"))}</strong></p>${parrafos(texto(d, "texto"))}`,
  },
  cifras: {
    nombre: "Cifras grandes",
    para: "Hasta cuatro números que se quedan en la cabeza.",
    grupo: "Mostrar",
    campos: [
      { clave: "cifras", rotulo: "Cifras", tipo: "filas", agregar: "Agregar cifra", maximo: 4, campos: [{ clave: "valor", rotulo: "Cifra", tipo: "renglon", ejemplo: "47 t" }, { clave: "texto", rotulo: "De qué", tipo: "renglon", ejemplo: "de plástico recuperadas cada mes" }] },
      FUENTE,
    ],
    nuevo: () => ({ cifras: [{ valor: "", texto: "" }, { valor: "", texto: "" }], fuente: "" }),
    falta: (d) => (filas(d, "cifras").length ? null : "Pon al menos una cifra."),
    html: (d) => `<ul>${filas(d, "cifras").map((c) => `<li><strong>${enLinea(texto(c, "valor"))}</strong> ${enLinea(texto(c, "texto"))}</li>`).join("")}</ul>${fuente(d)}`,
  },
  tabla: {
    nombre: "Tabla",
    para: "Comparar cosas. Se puede pegar desde Excel.",
    grupo: "Mostrar",
    campos: [{ ...TITULO, ejemplo: "Pirotubular y acuotubular, comparadas" }, { clave: "filas", rotulo: "Tabla", tipo: "rejilla", ayuda: "El primer renglón son los títulos. Puedes copiar un pedazo de Excel y pegarlo en cualquier casilla." }, FUENTE],
    nuevo: () => ({ titulo: "", filas: [["", "", ""], ["", "", ""], ["", "", ""]], fuente: "" }),
    falta: (d) => (rejilla(d).length >= 2 && rejilla(d)[0].length >= 2 ? null : "La tabla necesita al menos dos columnas y un renglón debajo de los títulos."),
    html: tabla,
  },
  grafica: {
    nombre: "Gráfica",
    para: "Barras o líneas con tus números. Se dibuja sola.",
    grupo: "Mostrar",
    campos: [
      { ...TITULO, ejemplo: "Horas de parada por mes" },
      { clave: "forma", rotulo: "Forma", tipo: "opcion", opciones: [["barras", "Barras: comparar cosas"], ["linea", "Línea: ver cómo cambia algo"]] },
      { clave: "unidad", rotulo: "Unidad", tipo: "renglon", ejemplo: "horas" },
      { clave: "filas", rotulo: "Números", tipo: "rejilla", ayuda: "En la primera columna van los nombres y en las otras, los números. El primer renglón dice qué es cada columna. Hasta tres columnas de números. En una línea, los últimos renglones de una columna pueden quedar vacíos: así llega solo hasta hoy." },
      FUENTE,
    ],
    nuevo: () => ({ titulo: "", forma: "barras", unidad: "", filas: [["", ""], ["", ""], ["", ""], ["", ""]], fuente: "" }),
    falta: (d) => {
      const [cabeza, ...resto] = rejilla(d);
      if (!cabeza || cabeza.length < 2 || resto.length < 2) return "Faltan números: pon los títulos arriba y al menos dos renglones.";
      if (cabeza.length > 4) return "Caben hasta tres columnas de números.";
      for (let j = 1; j < cabeza.length; j++) {
        const columna = resto.map((f) => f[j]);
        // El avance real de una obra llega solo hasta hoy: lo que falta se deja vacío.
        if (texto(d, "forma") === "linea") while (columna.length > 1 && !columna[columna.length - 1]) columna.pop();
        const mala = columna.find((c) => !Number.isFinite(numero(c)));
        if (mala !== undefined) return `«${mala || "vacío"}» no es un número.`;
      }
      return null;
    },
    html: tabla,
  },
  figura: {
    nombre: "Foto con pie",
    para: "Una foto grande, con lo que se ve y de quién es.",
    grupo: "Mostrar",
    campos: [
      { clave: "foto", rotulo: "Foto", tipo: "foto" },
      { clave: "alt", rotulo: "Qué se ve", tipo: "renglon", ayuda: "Lo leen los buscadores y quien no puede ver la pantalla." },
      { clave: "pie", rotulo: "Pie de foto", tipo: "renglon" },
      { clave: "credito", rotulo: "De quién es", tipo: "renglon", ejemplo: "Nombre, Unsplash" },
      { clave: "ancho", rotulo: "Tamaño", tipo: "opcion", opciones: [["texto", "Como el texto"], ["ancha", "Más ancha"], ["toda", "De lado a lado"]] },
    ],
    nuevo: () => ({ foto: "", alt: "", pie: "", credito: "", ancho: "ancha" }),
    falta: (d) => (!texto(d, "foto") ? "Falta la foto." : !texto(d, "alt") ? "Falta decir qué se ve en la foto." : null),
    html: (d) =>
      enlaceBueno(texto(d, "foto"))
        ? `<figure><img src="${escapar(texto(d, "foto"))}" alt="${escapar(texto(d, "alt"))}">${texto(d, "pie") || texto(d, "credito") ? `<figcaption>${enLinea([texto(d, "pie"), texto(d, "credito") && `Foto: ${texto(d, "credito")}`].filter(Boolean).join(" "))}</figcaption>` : ""}</figure>`
        : "",
  },
  interactivo: {
    nombre: "Interactivo",
    para: "Modelos 3D, planos y gráficas que el lector toca.",
    grupo: "Mostrar",
    campos: [
      { clave: "pieza", rotulo: "Cuál", tipo: "pieza" },
      { ...TITULO, ayuda: "Vacío: sale con el suyo." },
      { clave: "pie", rotulo: "Texto debajo", tipo: "renglon" },
    ],
    nuevo: () => ({ pieza: "", titulo: "", pie: "" }),
    falta: (d) => (piezaDe(texto(d, "pieza")) ? null : "Escoge uno."),
    html: (d) => {
      const p = piezaDe(texto(d, "pieza"));
      return p ? `<p><strong>${enLinea(texto(d, "titulo") || p.titulo)}</strong></p>${p.alterno}${texto(d, "pie") ? `<p>${enLinea(texto(d, "pie"))}</p>` : ""}` : "";
    },
  },
  video: {
    nombre: "Video",
    para: "Uno propio o de YouTube. No carga hasta que lo toquen.",
    grupo: "Mostrar",
    campos: [
      { clave: "url", rotulo: "Enlace del video", tipo: "renglon", ayuda: "De YouTube, o la dirección de uno propio que ya esté en el sitio.", ejemplo: "https://www.youtube.com/watch?v=…" },
      { ...TITULO, ejemplo: "Así se arma un gemelo digital" },
      { clave: "texto", rotulo: "De qué trata, en una frase", tipo: "renglon" },
      { clave: "portada", rotulo: "Imagen antes de darle play", tipo: "foto" },
      { clave: "dura", rotulo: "Cuánto dura", tipo: "renglon", ejemplo: "1:07" },
    ],
    nuevo: () => ({ url: "", titulo: "", texto: "", portada: "", dura: "" }),
    falta: (d) => (!claveYoutube(texto(d, "url")) && !videoPropio(texto(d, "url")) ? "Ese enlace no es de YouTube ni de un video del sitio." : !texto(d, "titulo") ? "Falta el título." : null),
    html: (d) => {
      const v = claveYoutube(texto(d, "url"));
      const propio = videoPropio(texto(d, "url"));
      const enlace = v ? `href="https://www.youtube.com/watch?v=${v}" target="_blank" rel="noopener noreferrer"` : propio ? `href="${escapar(propio)}"` : "";
      return enlace ? `<p><a ${enlace}>${enLinea(plano(texto(d, "titulo")))}</a>${texto(d, "texto") ? `. ${enLinea(texto(d, "texto"))}` : ""}</p>` : "";
    },
  },
  simbologia: {
    nombre: "Tabla de símbolos ISA 5.1",
    para: `Los ${TOTAL} símbolos, las letras de la norma y el PDF, que se pide con el correo.`,
    grupo: "Mostrar",
    campos: [{ ...TITULO, ayuda: "Vacío: sale con el suyo." }],
    nuevo: () => ({ titulo: "" }),
    falta: () => null,
    html: () =>
      `<p><a href="/blog/que-es-un-pid#pedir-pdf">Recibir la tabla en PDF por correo (${PDF.paginas} páginas)</a></p><h3>Letras de la norma</h3><ul>${LETRAS.map(([l, primera, modifica, muestra, hace, funcion]) => `<li><strong>${l}.</strong> ${escapar([`De primera: ${primera.toLowerCase()}`, modifica && `como modificador: ${modifica.toLowerCase()}`, [muestra, hace].some(Boolean) && `después: ${[muestra, hace].filter(Boolean).join(" o ").toLowerCase()}`, funcion && `al final: ${funcion.toLowerCase()}`].filter(Boolean).join("; "))}.</li>`).join("")}</ul><h3>Etiquetas comunes</h3><p>${CODIGOS.map(([c, n]) => `${c}: ${escapar(n.toLowerCase())}`).join("; ")}.</p>${GRUPOS.map((g) => `<h3>${escapar(g.nombre)}</h3><p>${escapar(g.nota)}</p><ul>${g.simbolos.map(([, nombre, ingles]) => `<li>${escapar(nombre)} (${escapar(ingles)})</li>`).join("")}</ul>`).join("")}`,
  },
  quantycs: {
    nombre: "Cómo lo resuelve Quantycs",
    para: "Un vistazo al programa, unido al tema del artículo.",
    grupo: "Cerrar",
    campos: [
      { clave: "modulo", rotulo: "Módulo", tipo: "opcion", opciones: Object.entries(TEMAS).map(([k, t]) => [k, t.modulo ? `Quantycs ${t.modulo}` : t.nombre]) },
      { clave: "vistazo", rotulo: "Qué se ve al lado", tipo: "opcion", opciones: [["modulo", "La pantalla del módulo"], ["plano", "Un equipo y su plano, que se dibuja solo"], ["ninguno", "Nada, solo el texto"]] },
      { ...TITULO, ejemplo: "Su caldera, con todo lo que se sabe de ella" },
      { clave: "texto", rotulo: "Texto", tipo: "parrafo", ayuda: `Dos o tres frases, sin elogios. ${DOS_SENAS}` },
      { clave: "pasos", rotulo: "Pasos", tipo: "filas", agregar: "Agregar paso", maximo: 4, campos: [{ clave: "verbo", rotulo: "Verbo", tipo: "renglon", ejemplo: "Se crea" }, { clave: "texto", rotulo: "Qué pasa", tipo: "parrafo" }] },
    ],
    nuevo: () => ({ modulo: "planta", vistazo: "modulo", titulo: "", texto: "", pasos: [{ verbo: "", texto: "" }, { verbo: "", texto: "" }, { verbo: "", texto: "" }] }),
    falta: (d) => (!texto(d, "titulo") ? "Falta el título." : !texto(d, "texto") ? "Falta el texto." : texto(d, "vistazo") !== "ninguno" && filas(d, "pasos").length < (texto(d, "vistazo") === "plano" ? 4 : 3) ? `Esa pantalla va con ${texto(d, "vistazo") === "plano" ? "cuatro" : "tres"} pasos.` : null),
    html: (d) => `${titulo(d, "h2")}${parrafos(texto(d, "texto"))}${filas(d, "pasos").length ? `<ol>${filas(d, "pasos").map((p) => `<li><strong>${enLinea(texto(p, "verbo"))}.</strong> ${enLinea(texto(p, "texto"))}</li>`).join("")}</ol>` : ""}`,
  },
  preguntas: {
    nombre: "Preguntas frecuentes",
    para: "Las que la gente le hace a Google. Pueden salir en el buscador.",
    grupo: "Cerrar",
    campos: [
      { clave: "preguntas", rotulo: "Preguntas", tipo: "filas", agregar: "Agregar pregunta", maximo: 12, campos: [{ clave: "p", rotulo: "Pregunta", tipo: "renglon", ejemplo: "¿Cada cuánto se prueba una caldera?" }, { clave: "r", rotulo: "Respuesta", tipo: "parrafo", ayuda: `Que se entienda sola, sin leer lo demás. ${DOS_SENAS}` }] },
    ],
    nuevo: () => ({ preguntas: [{ p: "", r: "" }, { p: "", r: "" }, { p: "", r: "" }] }),
    falta: (d) => (filas(d, "preguntas").some((f) => !texto(f, "p") || !texto(f, "r")) ? "Hay una pregunta sin respuesta." : filas(d, "preguntas").length ? null : "Pon al menos una pregunta."),
    html: (d) => `<h2>Preguntas frecuentes</h2>${filas(d, "preguntas").map((f) => `<h3>${enLinea(texto(f, "p"))}</h3>${parrafos(texto(f, "r"))}`).join("")}`,
  },
} satisfies Record<string, Bloque>;

export type TipoBloque = keyof typeof BLOQUES;
export const bloqueDe = (tipo: string): Bloque | undefined => (Object.hasOwn(BLOQUES, tipo) ? (BLOQUES as Record<string, Bloque>)[tipo] : undefined);

/** Cómo se llama en la lista del panel: lo primero que diga. */
export function resumenDe(tipo: string, d: Datos): string {
  if (tipo === "interactivo") return texto(d, "titulo") || piezaDe(texto(d, "pieza"))?.titulo || "";
  const primera = Object.values(d).find((v) => Array.isArray(v) && v.length && !Array.isArray(v[0])) as Fila[] | undefined;
  return plano(texto(d, "titulo") || texto(d, "formula") || texto(d, "pie") || texto(d, "texto") || (primera?.[0] ? Object.values(primera[0]).filter(Boolean).join(" ") : "") || rejilla(d)[0]?.join(" · ") || "");
}

/** Los datos en un atributo. Sin `<`, `>` ni `&`: así el cuerpo se puede partir sin un lector de HTML. */
const empacar = (d: Datos) => JSON.stringify(d).replace(/[<>&]/g, (c) => `\\u00${c.charCodeAt(0).toString(16)}`);

/** Deja solo lo que el bloque conoce, con su forma. */
export function ordenar(tipo: string, d: unknown): Datos | null {
  const b = bloqueDe(tipo);
  if (!b || !d || typeof d !== "object") return null;
  const suelto = (c: CampoBloque, v: unknown): string => {
    const t = typeof v === "string" ? v.slice(0, 4000) : typeof v === "number" ? String(v) : "";
    return c.opciones ? (c.opciones.some(([o]) => o === t) ? t : c.opciones[0][0]) : t;
  };
  const sale: Datos = {};
  for (const c of b.campos) {
    const v = (d as Record<string, unknown>)[c.clave];
    if (c.tipo === "filas") sale[c.clave] = (Array.isArray(v) ? v : []).slice(0, c.maximo ?? 20).map((f) => Object.fromEntries((c.campos ?? []).map((s) => [s.clave, suelto(s, f?.[s.clave])])));
    else if (c.tipo === "rejilla") sale[c.clave] = (Array.isArray(v) ? v : []).filter(Array.isArray).slice(0, 60).map((f: unknown[]) => f.slice(0, 8).map((x) => String(x ?? "").slice(0, 600)));
    else sale[c.clave] = suelto(c, v);
  }
  if (tipo === "interactivo" && !Object.hasOwn(PIEZAS, texto(sale, "pieza"))) sale.pieza = "";
  return sale;
}

/** El bloque como se guarda. */
export const guardado = (tipo: string, d: Datos) => {
  const limpio = ordenar(tipo, d);
  return limpio ? { atributos: { "data-bloque": tipo, "data-datos": empacar(limpio) }, dentro: bloqueDe(tipo)!.html(limpio) } : null;
};
export const aSeccion = (tipo: string, d: Datos) => {
  const g = guardado(tipo, d);
  return g ? `<section data-bloque="${tipo}" data-datos="${escapar(g.atributos["data-datos"])}">${g.dentro}</section>` : "";
};
