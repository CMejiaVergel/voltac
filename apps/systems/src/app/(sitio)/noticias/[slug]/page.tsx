import * as React from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Bloque, anchoDe } from "@/components/sitio/articulo/Bloque";
import { Compartir } from "@/components/sitio/articulo/Compartir";
import { Indice } from "@/components/sitio/articulo/Indice";
import { T } from "@/components/sitio/articulo/T";
import { Tarjeta } from "@/components/sitio/articulo/Tarjeta";
import { Borrador } from "@/components/sitio/lectura/Borrador";
import { fechaLarga } from "@/content/fechas";
import { CONTACT, MAIN_ACTION } from "@/content/services";
import { conIndice, partes, type Parte } from "@/lib/articulo/cuerpo";
import { esquemaDe } from "@/lib/articulo/esquema";
import { articuloDe, relacionados, type Articulo } from "@/lib/articulo/leer";
import { temaDe } from "@/lib/articulo/tonos";
import { VISTA_PREVIA } from "@/lib/noticias";
import "@/components/sitio/lectura/lectura.css";
import "@/components/sitio/articulo/nota.css";

// La base de datos no existe mientras se construye el sitio.
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ borrador?: string }> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const hallado = await articuloDe((await params).slug, !!(await searchParams).borrador);
  if (!hallado) return {};
  const { articulo: a, previa } = hallado;
  const url = `/noticias/${a.slug}`;
  const descripcion = a.descripcion || a.resumen.slice(0, 160);
  const imagen = a.portada ? { url: a.portada, alt: a.portadaAlt || a.titulo } : { url: "/og-voltac.jpg?v=3", width: 1200, height: 630, alt: "Voltac Systems" };
  return {
    // Google corta cerca de las sesenta letras: si es largo, sin el nombre de la empresa, que él pone aparte.
    title: a.titulo.length > 44 ? { absolute: a.titulo } : a.titulo,
    description: descripcion,
    keywords: a.etiquetas,
    authors: [{ name: "Voltac Systems", url: CONTACT.site }],
    alternates: { canonical: url, types: { "text/markdown": `${url}/texto.md` } },
    robots: previa ? { index: false, follow: false } : undefined,
    openGraph: { type: "article", locale: "es_CO", siteName: "Voltac Systems", url, title: a.titulo, description: descripcion, images: [imagen], publishedTime: a.publicado, modifiedTime: a.actualizado || undefined, tags: a.etiquetas },
    twitter: { card: "summary_large_image" },
  };
}

type Renglon = { clase: "texto" | "ancho" | "toda"; notas: (Parte & { id?: string })[]; parte: (Parte & { id?: string }) | null; n: number };

/** Los recuadros van al margen del texto que sigue. Si no sigue texto, quedan en la columna. */
function enRenglones(lista: (Parte & { id?: string })[]): Renglon[] {
  const sale: Renglon[] = [];
  let notas: Renglon["notas"] = [];
  const soltar = () => {
    if (notas.length) sale.push({ clase: "texto", notas, parte: null, n: sale.length });
    notas = [];
  };
  for (const p of lista) {
    if ("tipo" in p && p.tipo === "nota") {
      notas.push(p);
      continue;
    }
    const clase = "html" in p ? "texto" : anchoDe(p.tipo, p.datos);
    if (clase !== "texto") soltar();
    sale.push({ clase, notas, parte: p, n: sale.length });
    notas = [];
  }
  soltar();
  return sale;
}

const Pinta = ({ parte: p, slug, n }: { parte: Parte & { id?: string }; slug: string; n: number }) =>
  "html" in p ? <div className="texto" dangerouslySetInnerHTML={{ __html: p.html }} /> : <Bloque tipo={p.tipo} datos={p.datos} id={p.id} slug={slug} n={n} />;

export default async function NotaPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const hallado = await articuloDe(slug, !!(await searchParams).borrador);
  if (!hallado) notFound();
  const { articulo: a, previa } = hallado;
  const tema = temaDe(a.tema);
  const { partes: lista, indice } = conIndice(partes(a.cuerpo));
  const otros = await relacionados(a);
  const url = `${CONTACT.site}/noticias/${a.slug}`;

  return (
    <article className="nota" style={{ "--tono": a.tono.fondo, "--tono-tinta": a.tono.tinta } as React.CSSProperties}>
      {previa && slug !== VISTA_PREVIA && <Borrador />}
      {!previa && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: esquemaDe(a) }} />}

      <header className="nota-abre" data-abre={a.tono.oscuro ? undefined : "claro"} data-sin-foto={a.portada ? undefined : ""}>
        <div className="nota-abre__texto">
          <h1 data-largo={a.titulo.length > 60 ? "" : undefined}>{a.titulo}</h1>
          {a.resumen && <T como="p" className="nota-abre__corta" de={a.resumen} />}
          <Datos a={a} />
        </div>
        {a.portada && (
          <div className="nota-abre__foto">
            <Image src={a.portada} alt={a.portadaAlt} fill sizes="(max-width: 900px) 100vw, 50vw" preload />
          </div>
        )}
      </header>

      <div className="nota__cuerpo" data-indice={indice.length > 2 ? "" : undefined}>
        {indice.length > 2 && <Indice entradas={indice} />}
        {enRenglones(lista).map(({ clase, notas, parte, n }) => (
          <div key={n} className={`en-${clase}`}>
            {notas.map((p, i) => (
              <Pinta key={i} parte={p} slug={a.slug} n={n} />
            ))}
            {parte && <Pinta parte={parte} slug={a.slug} n={n} />}
          </div>
        ))}

        <footer className="en-texto nota__cierre">
          {a.fuentes.length > 0 && (
            <section>
              <h2>Fuentes</h2>
              <ul>
                {a.fuentes.map((f, i) => (
                  <li key={i}>
                    <T de={/^https?:\/\/\S+$/.test(f) ? `[${f.replace(/^https?:\/\/(www\.)?/, "")}](${f})` : f} />
                  </li>
                ))}
              </ul>
            </section>
          )}
          <Compartir url={url} titulo={a.titulo} cita={`Voltac Systems (${new Date(a.publicado).getFullYear() || ""}). ${a.titulo}. ${url}`} />
        </footer>
      </div>

      {otros.length > 0 && (
        <section className="nota-otros" aria-labelledby="siga">
          <h2 id="siga">Siga leyendo</h2>
          <ul className="tarjetas tarjetas--tres">
            {otros.map((o) => (
              <Tarjeta key={o.id} a={o} />
            ))}
          </ul>
        </section>
      )}

      <section className="nota-fin">
        <h2>¿Así le pasa en su empresa?</h2>
        <div>
          <p>Cuéntenos cómo trabaja hoy. En 30 minutos vemos qué le sirve y le decimos cuánto cuesta.</p>
          <p className="acciones">
            <Link href={tema ? `/cotizar?servicio=${tema.slug}` : "/cotizar"} className="boton">
              {MAIN_ACTION}
            </Link>
            {tema?.modulo && (
              <Link href={`/servicios#${tema.slug}`} className="enlace">
                Conocer Quantycs {tema.modulo}
              </Link>
            )}
          </p>
        </div>
      </section>
    </article>
  );
}

function Datos({ a }: { a: Articulo }) {
  const tema = temaDe(a.tema);
  return (
    <p className="nota-abre__datos">
      {a.actualizado ? (
        <span>
          Actualizado el <time dateTime={a.actualizado}>{fechaLarga(a.actualizado)}</time>
        </span>
      ) : (
        <time dateTime={a.publicado}>{fechaLarga(a.publicado)}</time>
      )}
      <span>{a.minutos === 1 ? "1 minuto" : `${a.minutos} minutos`}</span>
      {tema && <Link href={`/noticias?tema=${a.tema}`}>{tema.nombre}</Link>}
    </p>
  );
}
