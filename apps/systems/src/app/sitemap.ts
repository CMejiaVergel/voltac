import type { MetadataRoute } from "next";
import { instante } from "@voltac/core/fechas";
import { CONTACT } from "@/content/services";
import { direccionDe } from "@/lib/articulo/entregas";
import { publicados } from "@/lib/articulo/leer";

// Una noticia programada entra sola cuando llega su hora.
export const dynamic = "force-dynamic";

const FIJAS: [ruta: string, cada: "weekly" | "monthly" | "yearly", peso: number][] = [
  ["", "weekly", 1],
  ["/servicios", "monthly", 0.9],
  ["/proyectos", "weekly", 0.8],
  ["/nosotros", "monthly", 0.6],
  ["/cotizar", "yearly", 0.7],
  ["/politica-de-privacidad", "yearly", 0.3],
  ["/terminos-y-condiciones", "yearly", 0.3],
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const lista = await publicados();
  const cambio = lista.map((a) => instante(a.actualizado || a.publicado)!);
  return [
    // Sin fecha: decir que cambiaron hoy, todos los días, hace que Google deje de creerle a la fecha.
    ...FIJAS.map(([ruta, changeFrequency, priority]) => ({ url: `${CONTACT.site}${ruta}`, changeFrequency, priority })),
    { url: `${CONTACT.site}/blog`, lastModified: cambio.length ? new Date(Math.max(...cambio.map(Number))) : undefined, changeFrequency: "daily", priority: 0.9 },
    ...lista.map((a, i) => ({
      url: direccionDe(a),
      lastModified: cambio[i],
      changeFrequency: "monthly" as const,
      priority: 0.8,
      images: a.portada ? [new URL(a.portada, CONTACT.site).href] : undefined,
    })),
  ];
}
