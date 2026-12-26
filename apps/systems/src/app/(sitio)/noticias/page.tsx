import Image from "next/image";
import Link from "next/link";
import { getDB } from "@/lib/db";
import { VISIBLE } from "@/lib/noticias";
import { Retrato } from "@/components/sitio/Retrato";
import { FOTOS } from "@/content/imagenes";
import { fechaLarga } from "@/content/fechas";
import "@/components/sitio/lectura/lectura.css";

export const dynamic = "force-dynamic";

export const metadata = {
  alternates: { canonical: "/noticias" },
  title: "Noticias y aprendizajes",
  description: "Lo que aprendemos en proyectos reales, explicado sin tecnicismos: qué se puede automatizar hoy en una empresa, qué todavía no conviene y cómo saber por dónde empezar.",
};

interface Noticia {
  id: number;
  slug: string;
  titulo: string;
  cuerpo: string;
  imagen_portada: string | null;
  fecha_publicacion: string;
}

/** Primer párrafo del artículo, sin etiquetas y sin cortar palabras. */
function resumen(html: string, largo: number): string {
  const parrafo = html.match(/<p[^>]*>([\s\S]*?\S[\s\S]*?)<\/p>/)?.[1] ?? html;
  const texto = parrafo.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
  if (texto.length <= largo) return texto;
  return `${texto.slice(0, texto.lastIndexOf(" ", largo)).replace(/[\s.,;:]+$/, "")}…`;
}

export default async function NoticiasPage() {
  const db = await getDB();
  const noticias: Noticia[] = await db.all(
    `SELECT id, slug, titulo, cuerpo, imagen_portada, fecha_publicacion FROM news_entries WHERE ${VISIBLE} ORDER BY fecha_publicacion DESC`,
  );

  return (
    <>
      <section className="apertura apertura--noticias" data-abre="claro">
        <div className="apertura__texto">
          <h1>Noticias y aprendizajes.</h1>
          <p>
            Lo que vamos aprendiendo en proyectos reales, explicado sin tecnicismos: qué se puede
            automatizar hoy, qué todavía no conviene y cómo saber por dónde empezar.
          </p>
        </div>
        <Retrato foto={FOTOS.carpeta} prioridad sizes="(max-width: 900px) 74vw, 40vw" className="apertura__persona" />
      </section>

      <div className="noticias">
        {noticias.length === 0 ? (
          <p className="vacio">Aún no hay artículos publicados en el blog.</p>
        ) : (
          <ul>
            {noticias.map((n, i) => (
              <li key={n.id} className={i === 0 ? "noticia noticia--primera" : "noticia"}>
                <Link href={`/noticias/${n.slug}`}>
                  {n.imagen_portada && (
                    <div className="noticia__foto">
                      <Image src={n.imagen_portada} alt="" fill sizes={i === 0 ? "(max-width: 900px) 100vw, 56vw" : "(max-width: 900px) 40vw, 22vw"} />
                    </div>
                  )}
                  <div className="noticia__texto">
                    <h2>{n.titulo}</h2>
                    <p>{resumen(n.cuerpo, i === 0 ? 260 : 170)}</p>
                    <time dateTime={n.fecha_publicacion}>{fechaLarga(n.fecha_publicacion)}</time>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
