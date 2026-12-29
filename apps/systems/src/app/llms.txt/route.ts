import { LLMS } from "@/content/llms";
import { cortaDe, direccionDe, entregar } from "@/lib/articulo/entregas";
import { publicados } from "@/lib/articulo/leer";

export const dynamic = "force-dynamic";

/** Qué es Voltac y qué explica, para los asistentes de IA. Cada artículo va con su versión en texto. */
export async function GET() {
  const lista = await publicados();
  const articulos = lista.map((a) => `- [${a.titulo}](${direccionDe(a)}/texto.md): ${cortaDe(a).replace(/\s+/g, " ")}`);
  return entregar([LLMS, articulos.length > 0 && `## Artículos\n${articulos.join("\n")}`].filter(Boolean).join("\n\n") + "\n", "text/plain");
}
