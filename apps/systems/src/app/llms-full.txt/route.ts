import { LLMS } from "@/content/llms";
import { enMarkdown, entregar } from "@/lib/articulo/entregas";
import { publicados } from "@/lib/articulo/leer";

export const dynamic = "force-dynamic";

/** Lo mismo que `llms.txt`, con todos los artículos completos. */
export async function GET() {
  return entregar(`${[LLMS, ...(await publicados()).map(enMarkdown)].join("\n\n\n")}\n`, "text/plain");
}
