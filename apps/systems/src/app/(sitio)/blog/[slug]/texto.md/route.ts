import { articuloDe } from "@/lib/articulo/leer";
import { direccionDe, enMarkdown, entregar } from "@/lib/articulo/entregas";
import { VISTA_PREVIA } from "@/lib/noticias";

export const dynamic = "force-dynamic";

/** El artículo en texto, para los asistentes de IA. La página es la que cuenta para los buscadores. */
export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const hallado = slug === VISTA_PREVIA ? null : await articuloDe(slug, false);
  if (!hallado) return new Response("No existe", { status: 404 });
  return entregar(enMarkdown(hallado.articulo), "text/markdown", { Link: `<${direccionDe(hallado.articulo)}>; rel="canonical"` });
}
