import { enLinea } from "@/lib/articulo/texto";

/** Un texto con sus dos señas (negrilla y enlaces). `enLinea` ya escapa todo lo demás. */
export function T({ de, como: Etiqueta = "span", ...resto }: { de: string; como?: "span" | "p" | "strong" | "h2" | "h3" | "h4" | "figcaption" | "caption" | "td" | "th"; className?: string; id?: string }) {
  return <Etiqueta {...resto} dangerouslySetInnerHTML={{ __html: enLinea(de) }} />;
}
