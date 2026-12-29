import { instante } from "@voltac/core/fechas";
import { CONTACT } from "@/content/services";
import { partes, preguntasDe, videosDe } from "./cuerpo";
import type { Articulo } from "./leer";
import { sinHtml } from "./texto";
import { duracionIso } from "./video";
import { TIPOS, temaDe, type ClaveTipo } from "./tonos";

/**
 * Lo mismo que se lee en la página, en el formato que piden Google y los asistentes de IA:
 * qué es, quién lo escribe, cuándo cambió, qué preguntas contesta y de dónde salen los datos.
 */
export function esquemaDe(a: Articulo): string {
  const url = `${CONTACT.site}/blog/${a.slug}`;
  const iso = (f: string) => instante(f)?.toISOString();
  const empresa = { "@type": "Organization", name: "Voltac Systems", url: CONTACT.site, logo: { "@type": "ImageObject", url: `${CONTACT.site}/Logo_fondo_claro.png` } };
  const preguntas = preguntasDe(partes(a.cuerpo));
  const citas = [...`${a.cuerpo} ${a.fuentes.join(" ")}`.matchAll(/(?:href="|\]\()(https?:\/\/[^")\s]+)/g)].map((m) => m[1].replace(/&amp;/g, "&"));

  const grafo: object[] = [
    {
      "@type": TIPOS[a.tipo as ClaveTipo]?.esquema ?? "Article",
      "@id": `${url}#articulo`,
      headline: a.titulo,
      description: a.descripcion || a.resumen,
      abstract: a.resumen || undefined,
      image: a.portada ? [new URL(a.portada, CONTACT.site).href] : undefined,
      datePublished: iso(a.publicado),
      dateModified: iso(a.actualizado || a.publicado),
      inLanguage: "es-CO",
      isAccessibleForFree: true,
      author: empresa,
      publisher: empresa,
      mainEntityOfPage: url,
      articleSection: temaDe(a.tema)?.nombre,
      keywords: a.etiquetas.join(", ") || undefined,
      wordCount: a.palabras,
      timeRequired: `PT${a.minutos}M`,
      citation: citas.length ? [...new Set(citas)] : undefined,
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Blog", item: `${CONTACT.site}/blog` },
        { "@type": "ListItem", position: 2, name: a.titulo, item: url },
      ],
    },
  ];
  if (preguntas.length) {
    grafo.push({
      "@type": "FAQPage",
      "@id": `${url}#preguntas`,
      mainEntity: preguntas.map((p) => ({ "@type": "Question", name: p.pregunta, acceptedAnswer: { "@type": "Answer", text: sinHtml(p.respuesta) } })),
    });
  }
  for (const v of videosDe(a.cuerpo)) {
    grafo.push({
      "@type": "VideoObject",
      "@id": `${url}#video`,
      name: v.titulo,
      description: v.texto || a.descripcion || a.resumen,
      thumbnailUrl: v.portada ? [new URL(v.portada, CONTACT.site).href] : a.portada ? [new URL(a.portada, CONTACT.site).href] : undefined,
      contentUrl: new URL(v.url, CONTACT.site).href,
      uploadDate: iso(a.actualizado || a.publicado),
      duration: duracionIso(v.dura),
      inLanguage: "es-CO",
      publisher: empresa,
      isPartOf: { "@id": `${url}#articulo` },
    });
  }
  // Un «</script>» dentro de un texto cerraría la etiqueta antes de tiempo.
  return JSON.stringify({ "@context": "https://schema.org", "@graph": grafo }).replace(/</g, "\\u003c");
}
