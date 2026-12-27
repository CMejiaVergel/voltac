import Link from "next/link";
import { Tarjeta } from "@/components/sitio/articulo/Tarjeta";
import { Retrato } from "@/components/sitio/Retrato";
import { FOTOS } from "@/content/imagenes";
import { CONTACT } from "@/content/services";
import { publicados } from "@/lib/articulo/leer";
import { TEMAS, temaDe, type ClaveTema } from "@/lib/articulo/tonos";
import { instante } from "@voltac/core/fechas";
import "@/components/sitio/lectura/lectura.css";
import "@/components/sitio/articulo/lista.css";

export const dynamic = "force-dynamic";

export const metadata = {
  alternates: { canonical: "/noticias", types: { "application/rss+xml": "/noticias/rss.xml" } },
  title: "Noticias y guías para la industria",
  description: "Cómo funciona una caldera, cómo se lee un P&ID, qué piden las normas y cómo llevar equipos, herramientas y obras. Explicado sin tecnicismos.",
};

/** Cuánto ocupa cada tarjeta, de 12: filas de dos y de tres, sin que quede ninguna suelta. */
function reparto(n: number): number[] {
  const sale: number[] = [];
  for (let fila = 0, falta = n; falta > 0; fila++) {
    let caben = Math.min(falta, fila % 2 ? 3 : 2);
    if (falta - caben === 1) caben = caben === 2 ? 3 : 2;
    sale.push(...(caben === 1 ? [12] : caben === 3 ? [4, 4, 4] : fila % 4 ? [5, 7] : [7, 5]));
    falta -= caben;
  }
  return sale;
}

export default async function NoticiasPage({ searchParams }: { searchParams: Promise<{ tema?: string }> }) {
  const todos = await publicados();
  const pedido = (await searchParams).tema;
  const tema = temaDe(pedido) ? pedido : undefined;
  const lista = tema ? todos.filter((a) => a.tema === tema) : todos;
  const hay = (Object.keys(TEMAS) as ClaveTema[]).filter((t) => todos.some((a) => a.tema === t));
  const [primero, ...resto] = lista;
  const anchos = reparto(resto.length);

  const esquema = {
    "@context": "https://schema.org",
    "@type": "Blog",
    "@id": `${CONTACT.site}/noticias`,
    name: "Noticias de Voltac Systems",
    inLanguage: "es-CO",
    publisher: { "@type": "Organization", name: "Voltac Systems", url: CONTACT.site },
    blogPost: todos.map((a) => ({ "@type": "BlogPosting", headline: a.titulo, url: `${CONTACT.site}/noticias/${a.slug}`, datePublished: instante(a.publicado)?.toISOString() })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(esquema).replace(/</g, "\\u003c") }} />
      <section className="apertura apertura--noticias" data-abre="claro">
        <div className="apertura__texto">
          <h1>Noticias para planta, obra y bodega.</h1>
          <p>Cómo funcionan los equipos, qué cambió en las normas y cómo lo resuelven otros. Explicado sin tecnicismos.</p>
        </div>
        <Retrato foto={FOTOS.carpeta} prioridad sizes="(max-width: 900px) 74vw, 40vw" className="apertura__persona" />
      </section>

      <div className="revista" id="lista">
        {hay.length > 1 && (
          <nav className="revista__temas" aria-label="Temas">
            <Link href="/noticias#lista" scroll={false} aria-current={tema ? undefined : "page"}>
              Todo
            </Link>
            {hay.map((t) => (
              <Link key={t} href={`/noticias?tema=${t}#lista`} scroll={false} aria-current={tema === t ? "page" : undefined}>
                {TEMAS[t].nombre}
              </Link>
            ))}
          </nav>
        )}
        {primero ? (
          <ul className="tarjetas revista__lista">
            <Tarjeta a={primero} titular prioridad sizes="(max-width: 900px) 100vw, 60vw" />
            {resto.map((a, i) => (
              <Tarjeta key={a.id} a={a} ancho={anchos[i]} sizes={anchos[i] > 5 ? "(max-width: 900px) 100vw, 56vw" : "(max-width: 900px) 100vw, 40vw"} />
            ))}
          </ul>
        ) : (
          <p className="vacio">Todavía no hay artículos publicados.</p>
        )}
      </div>
    </>
  );
}
