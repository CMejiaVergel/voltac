import { bloqueDe, filas, texto } from "./bloques";
import { partes, preguntasDe } from "./cuerpo";
import { palabras, sinHtml } from "./texto";

/**
 * Qué le falta a un artículo para que lo encuentren y para que se vea como los demás.
 *
 * No impide publicar: es la lista que uno repasaría antes. Un buscador o un asistente de IA cita
 * la página que contesta la pregunta en las primeras líneas, con palabras de la gente y con
 * fuentes; de ahí salen casi todos los puntos.
 */
export interface Revisable {
  titulo: string;
  resumen: string;
  descripcion: string;
  cuerpo: string;
  fuentes: string;
  keywords: string[];
  hayFoto: boolean;
  portada_alt: string;
}
export interface Revision {
  bien: boolean;
  que: string;
  /** Qué hacer, si falta. */
  como: string;
  /** Lleva a esa parte del formulario. */
  donde: "titulo" | "resumen" | "descripcion" | "portada" | "cuerpo" | "fuentes" | "etiquetas";
}

/** Lo que las plantillas dejan entre corchetes para cambiar. */
export const HUECO = /\[(?:Escribe|Pon|Cambia|Di|Cuenta)\b[^\]]*\]/;

const enlaces = (html: string) => (html.match(/<a\b[^>]*href="https?:/g) ?? []).length;

export function revisar(n: Revisable): Revision[] {
  const lista = partes(n.cuerpo);
  const corrido = lista.flatMap((p) => ("html" in p ? [p.html] : []));
  const bloques = lista.flatMap((p) => ("tipo" in p ? [p] : []));
  const hay = (...tipos: string[]) => bloques.some((b) => tipos.includes(b.tipo));
  const largos = corrido.flatMap((h) => [...h.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/g)]).filter((m) => palabras(sinHtml(m[1])) > 95).length;
  const subtitulos = corrido.reduce((s, h) => s + (h.match(/<h2\b/g) ?? []).length, 0) + bloques.filter((b) => b.tipo === "quantycs" || b.tipo === "preguntas").length;
  const corta = palabras(n.resumen);
  const total = palabras(sinHtml(n.cuerpo));
  const sinTerminar = bloques.map((b) => bloqueDe(b.tipo)?.falta(b.datos) && bloqueDe(b.tipo)?.nombre).filter(Boolean);
  const mudas = corrido.flatMap((h) => [...h.matchAll(/<img\b([^>]*)>/g)]).filter((m) => !/alt="[^"]+"/.test(m[1])).length;
  const preguntas = preguntasDe(lista).length;
  const citas = enlaces(n.cuerpo) + (n.fuentes.match(/https?:\/\//g) ?? []).length + bloques.reduce((s, b) => s + (/\]\(https?:/.test(JSON.stringify(b.datos)) ? 1 : 0), 0);

  const puntos: (Revision | false)[] = [
    { donde: "titulo", bien: n.titulo.length >= 20 && n.titulo.length <= 75, que: "Un título que la gente buscaría", como: n.titulo.length > 75 ? "Pasa de 75 letras: Google lo va a cortar." : "Mejor si es la pregunta tal como se escribe en Google." },
    { donde: "resumen", bien: corta >= 20 && corta <= 70, que: "La respuesta en dos o tres frases", como: corta > 70 ? `Tiene ${corta} palabras. Con 70 basta.` : "Es lo primero que se lee y lo que un asistente de IA copia. Entre 20 y 70 palabras." },
    { donde: "descripcion", bien: n.descripcion.length >= 70 && n.descripcion.length <= 165, que: "Lo que saldrá en Google", como: n.descripcion.length > 165 ? "Pasa de 165 letras: se va a cortar." : "Una frase de 70 a 165 letras que invite a entrar." },
    { donde: "portada", bien: n.hayFoto && !!n.portada_alt.trim(), que: "Portada, y qué se ve en ella", como: n.hayFoto ? "Falta decir qué se ve en la portada." : "Falta la portada." },
    { donde: "cuerpo", bien: total >= 450, que: "Texto suficiente", como: `Va en ${total} palabras. Con menos de 450 es difícil que aparezca en los buscadores.` },
    { donde: "cuerpo", bien: subtitulos >= 3, que: "Subtítulos para encontrar cada cosa", como: "Pon al menos tres. Con ellos se arma el índice del comienzo." },
    { donde: "cuerpo", bien: !largos, que: "Párrafos cortos", como: largos === 1 ? "Hay un párrafo de más de 95 palabras: pártelo en dos." : `Hay ${largos} párrafos de más de 95 palabras: pártelos.` },
    { donde: "cuerpo", bien: hay("interactivo", "grafica", "tabla", "figura", "cifras", "linea", "video", "simbologia") || corrido.some((h) => /<img\b/.test(h)), que: "Algo que ver, además del texto", como: "Una tabla, una gráfica, una foto o un interactivo." },
    { donde: "cuerpo", bien: hay("quantycs"), que: "Cómo lo resuelve Quantycs", como: "Agrega el bloque, casi al final." },
    { donde: "cuerpo", bien: preguntas >= 3, que: "Al menos tres preguntas frecuentes", como: preguntas ? `Van ${preguntas}.` : "Agrega el bloque: Google y los asistentes las leen aparte." },
    { donde: "fuentes", bien: citas > 0, que: "Fuentes con su enlace", como: "Una cifra o una norma sin fuente no la cita nadie." },
    { donde: "etiquetas", bien: n.keywords.length >= 2, que: "Dos etiquetas o más", como: "Con ellas se escogen los artículos relacionados." },
    mudas > 0 && { donde: "cuerpo", bien: false, que: "Fotos con su descripción", como: "Hay una foto en el texto que no dice qué se ve." },
    sinTerminar.length > 0 && { donde: "cuerpo", bien: false, que: "Bloques completos", como: `Por terminar: ${sinTerminar.join(", ").toLowerCase()}.` },
    HUECO.test(sinHtml(n.cuerpo) + n.resumen) && { donde: "cuerpo", bien: false, que: "Textos de la plantilla", como: "Quedan partes entre corchetes sin cambiar." },
  ];
  return puntos.filter((p): p is Revision => !!p);
}

/** Lo que de verdad impide publicar: se vería mal en la página. */
export function impide(cuerpo: string, resumen: string): string | null {
  if (HUECO.test(sinHtml(cuerpo) + resumen)) return "Quedan textos de la plantilla entre corchetes. Cámbialos o bórralos.";
  for (const p of partes(cuerpo)) {
    if (!("tipo" in p)) continue;
    const b = bloqueDe(p.tipo)!;
    const falta = b.falta(p.datos);
    if (falta) return `${b.nombre}: ${falta.charAt(0).toLowerCase()}${falta.slice(1)}`;
    if (p.tipo === "preguntas" && !filas(p.datos, "preguntas").every((f) => texto(f, "r"))) return "Hay una pregunta sin respuesta.";
  }
  return null;
}
