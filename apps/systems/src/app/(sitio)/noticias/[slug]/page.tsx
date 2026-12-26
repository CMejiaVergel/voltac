import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { conPermiso } from "@voltac/core/permiso";
import { getDB } from "@/lib/db";
import { VISIBLE, etiquetasDe } from "@/lib/noticias";
import { CONTACT } from "@/content/services";
import { fechaLarga } from "@/content/fechas";
import { Copiar } from "@/components/sitio/contacto/Copiar";
import { Borrador } from "@/components/sitio/lectura/Borrador";
import "@/components/sitio/lectura/lectura.css";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const db = await getDB();
  const entry = await db.get(`SELECT titulo, cuerpo, imagen_portada, keywords FROM news_entries WHERE slug = ? AND ${VISIBLE}`, [slug]);

  if (!entry) return {};

  const plainText = entry.cuerpo.replace(/<[^>]+>/g, "").substring(0, 160);

  return {
    title: entry.titulo,
    description: plainText,
    keywords: etiquetasDe(entry.keywords),
    alternates: { canonical: `/noticias/${slug}` },
    openGraph: {
      title: entry.titulo,
      description: plainText,
      images: entry.imagen_portada ? [entry.imagen_portada] : [],
      type: "article",
    },
  };
}

export default async function NewsArticlePage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ borrador?: string }> }) {
  const { slug } = await params;
  const db = await getDB();
  let articulo = await db.get(`SELECT * FROM news_entries WHERE slug = ? AND ${VISIBLE}`, [slug]);
  // Quien escribe la puede ver antes de publicarla. Para los demás, no existe.
  const esBorrador = !articulo && !!(await searchParams).borrador && !!(await conPermiso("/admin/news"));
  if (esBorrador) articulo = await db.get("SELECT * FROM news_entries WHERE slug = ?", [slug]);

  if (!articulo) return notFound();

  const otras: { id: number; titulo: string; slug: string; fecha_publicacion: string }[] = await db.all(
    `SELECT id, titulo, slug, fecha_publicacion FROM news_entries WHERE ${VISIBLE} AND id != ? ORDER BY fecha_publicacion DESC LIMIT 4`,
    [articulo.id],
  );
  const url = `${CONTACT.site}/noticias/${articulo.slug}`;
  const temas = etiquetasDe(articulo.keywords);

  return (
    <article className="articulo" data-abre="claro">
      {esBorrador && <Borrador />}
      <header className="articulo__cabeza">
        <h1>{articulo.titulo}</h1>
        <time dateTime={articulo.fecha_publicacion}>{fechaLarga(articulo.fecha_publicacion)}</time>
      </header>

      {articulo.imagen_portada && (
        <div className="articulo__foto">
          <Image src={articulo.imagen_portada} alt="" fill sizes="100vw" priority />
        </div>
      )}

      <div className="articulo__columnas">
        <div>
          <div className="texto" dangerouslySetInnerHTML={{ __html: articulo.cuerpo }} />

          {articulo.fuentes && (
            <p className="articulo__fuentes">
              <strong>Fuentes:</strong> {articulo.fuentes}
            </p>
          )}

          <div className="articulo__compartir">
            <Copiar texto={url}>Copiar enlace</Copiar>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(`${articulo.titulo} ${url}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="copiar"
            >
              Compartir por WhatsApp
            </a>
            <a
              href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="copiar"
            >
              Compartir en LinkedIn
            </a>
          </div>

          {temas.length > 0 && <p className="articulo__temas">Etiquetas relacionadas: {temas.join(", ")}</p>}
        </div>

        <aside>
          <h2>Noticias de interés</h2>
          {otras.length === 0 ? (
            <p>Por ahora no hay más noticias publicadas.</p>
          ) : (
            <ul>
              {otras.map((o) => (
                <li key={o.id}>
                  <Link href={`/noticias/${o.slug}`}>
                    <span>{o.titulo}</span>
                    <time dateTime={o.fecha_publicacion}>{fechaLarga(o.fecha_publicacion)}</time>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link href="/noticias" className="enlace">
            Ver todas
          </Link>
        </aside>
      </div>
    </article>
  );
}
