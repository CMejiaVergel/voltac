import * as React from "react";
import { ArrowUpRight } from "lucide-react";
import { getDB } from "@/lib/db";
import { Persona } from "@/components/panel/Persona";
import { colorDe } from "@/components/panel/secciones";
import Link from "next/link";
import Image from "next/image";

export const dynamic = 'force-dynamic';

/** Aquí se trabaja con la hora de Colombia, aunque el servidor esté en otra. */
const enColombia = (como: Intl.DateTimeFormatOptions) => new Date().toLocaleString("es-CO", { timeZone: "America/Bogota", ...como });

export default async function AdminDashboardPage() {
  const db = await getDB();
  
  // -- Leads data
  const leads = await db.all('SELECT * FROM quotes WHERE isDeleted = 0 OR isDeleted IS NULL ORDER BY id DESC');
  const activeLeadsCount = leads.filter(l => l.stage !== 'Ganado' && l.stage !== 'Perdido').length;
  const recentLeads = leads.slice(0, 5);

  // -- Projects data
  const projects = await db.all("SELECT * FROM projects");
  const publishedProjects = projects.filter((p: any) => p.isPublished === 1);
  const techTypes = new Set(publishedProjects.map((p: any) => p.techType));
  const recentProjects = publishedProjects.sort((a: any, b: any) => b.id - a.id).slice(0, 3);

  // -- News data
  const news = await db.all("SELECT * FROM news_entries WHERE estado = 1 ORDER BY fecha_publicacion DESC");
  const recentNews = news.slice(0, 3);

  const hora = Number(enColombia({ hour: "numeric", hourCycle: "h23" }));
  const saludo = hora < 12 ? "Buenos días" : hora < 19 ? "Buenas tardes" : "Buenas noches";

  return (
    <div>
      <div className="pnl-cartel pnl-saludo">
        <div>
          <h1>{saludo}</h1>
          <p>{enColombia({ weekday: "long", day: "numeric", month: "long" })}</p>
        </div>
        <Persona nombre="tableta" ancho={700} alto={836} />
      </div>

      <div className="pnl-bloques">
        <Bloque href="/admin/leads" cifra={activeLeadsCount} que="Leads activos" nota="Sin cerrar todavía" vacio={recentLeads.length === 0 && "No hay leads todavía."}>
          {recentLeads.map((lead: any) => (
            <Link href={`/admin/leads?id=${lead.id}`} key={lead.id}>
              <span>
                <b>
                  {lead.fullName}
                  {lead.priority === 'Alta' && <i title="Prioridad alta" />}
                </b>
                <small>{lead.source} · {new Date(lead.createdAt).toLocaleDateString('es-CO')}</small>
              </span>
              <em>{lead.stage}</em>
            </Link>
          ))}
        </Bloque>

        <Bloque
          href="/admin/proyectos"
          cifra={publishedProjects.length}
          que="Proyectos publicados"
          nota={techTypes.size === 1 ? "Con una tecnología" : `Con ${techTypes.size} tecnologías distintas`}
          vacio={recentProjects.length === 0 && "No hay proyectos publicados."}
        >
          {recentProjects.map((p: any) => (
            <Link href="/admin/proyectos" key={p.id}>
              <Miniatura src={p.imageUrl} />
              <span>
                <b>{p.title || 'Sin título'}</b>
                <small>{p.techType}</small>
              </span>
            </Link>
          ))}
        </Bloque>

        <Bloque href="/admin/news" cifra={news.length} que="Noticias publicadas" nota="En la página" vacio={recentNews.length === 0 && "No hay noticias publicadas."}>
          {recentNews.map((n: any) => (
            <Link href="/admin/news" key={n.id}>
              <Miniatura src={n.imagen_portada} />
              <span>
                <b>{n.titulo}</b>
                <small>{new Date(n.fecha_publicacion).toLocaleDateString('es-CO')}</small>
              </span>
            </Link>
          ))}
        </Bloque>
      </div>
    </div>
  );
}

/** Una sección del panel: su color, su cifra y lo último que pasó en ella. */
function Bloque({ href, cifra, que, nota, vacio, children }: { href: string; cifra: number; que: string; nota: string; vacio: string | false; children: React.ReactNode }) {
  const { fondo, tinta } = colorDe(href);
  return (
    <section className="pnl-bloque">
      <Link href={href} className="pnl-bloque__cab" style={{ background: fondo, color: tinta }}>
        <b>{cifra}</b>
        <span>
          {que}
          <small>{nota}</small>
        </span>
        <ArrowUpRight size={26} aria-hidden="true" />
      </Link>
      {vacio ? <p>{vacio}</p> : children}
    </section>
  );
}

function Miniatura({ src }: { src?: string }) {
  return <span className="pnl-bloque__foto">{src && <Image src={src} alt="" fill sizes="56px" className="object-cover" />}</span>;
}
