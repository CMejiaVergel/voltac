import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { hoy, sumarDias, verDia, verInstante } from "@voltac/core/fechas";
import { conPermiso } from "@voltac/core/permiso";
import { cerrada, etapaDe } from "@voltac/core/prospectos/etapas";
import { puedeAcceder } from "@voltac/core/roles";
import { Persona } from "@/components/panel/Persona";
import { colorDe } from "@/components/panel/secciones";
import { citasEntre } from "@/lib/calendario/leer";
import { getDB } from "@/lib/db";
import { TIPO, vivo } from "@/lib/gestion/comun";
import { listarProyectos } from "@/lib/gestion/proyectos";
import { VISIBLE } from "@/lib/noticias";
import { pendientes } from "./pendientes";

export const dynamic = "force-dynamic";

export default async function InicioPage() {
  const persona = await conPermiso("/admin");
  if (!persona) return null; // El portero ya mandó a entrar; esto es solo por si acaso.
  const ve = (ruta: string) => puedeAcceder(persona.rol, ruta);

  const db = await getDB();
  const dia = hoy();
  const [hacer, agenda, activos, leads, proyectos, noticias] = await Promise.all([
    pendientes(persona.rol),
    ve("/admin/calendario") ? citasEntre(dia, sumarDias(dia, 7), persona.rol, persona.usuario) : [],
    ve("/admin/gestion") ? listarProyectos() : [],
    ve("/admin/leads") ? db.all("SELECT id, fullName, stage, priority, source, createdAt FROM quotes WHERE COALESCE(isDeleted, 0) = 0 ORDER BY id DESC") : [],
    ve("/admin/proyectos") ? db.all("SELECT id, title, techType, imageUrl FROM projects WHERE isPublished = 1 ORDER BY id DESC") : [],
    ve("/admin/news") ? db.all(`SELECT id, titulo, imagen_portada, fecha_publicacion FROM news_entries WHERE ${VISIBLE} ORDER BY fecha_publicacion DESC`) : [],
  ]);

  const hora = Number(new Date().toLocaleString("es-CO", { timeZone: "America/Bogota", hour: "numeric", hourCycle: "h23" }));
  const saludo = hora < 12 ? "Buenos días" : hora < 19 ? "Buenas tardes" : "Buenas noches";
  const proximas = agenda.filter((c) => !c.cerrada);
  const deHoy = proximas.filter((c) => c.dia <= dia && dia <= c.hasta);
  const enMarcha = activos.filter((p) => vivo(p.estado));
  const corta = { day: "numeric", month: "short", year: "numeric" } as const;

  return (
    <div>
      <div className="pnl-cartel pnl-saludo">
        <div>
          <h1>{saludo}</h1>
          <p>{verDia(hoy(), { weekday: "long", day: "numeric", month: "long" })}</p>
        </div>
        <Persona nombre="tableta" ancho={700} alto={836} />
      </div>

      {hacer.length ? (
        <nav className="pnl-hoy" aria-label="Lo pendiente de hoy">
          {hacer.map((p) => {
            const { fondo, tinta } = colorDe(p.seccion);
            return (
              <Link key={p.que} href={p.href}>
                <b style={{ background: fondo, color: tinta }}>{p.cuantos}</b>
                {p.que}
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
            );
          })}
        </nav>
      ) : (
        <p className="pnl-hoy__nada">No hay nada pendiente para hoy.</p>
      )}

      <div className="pnl-bloques">
        {ve("/admin/calendario") && (
          <Bloque href="/admin/calendario" cifra={deHoy.length} que="En el calendario de hoy" nota={`${proximas.length} en los próximos siete días`} vacio="No hay nada anotado para esta semana.">
            {(deHoy.length ? deHoy : proximas).slice(0, 5).map((c) => (
              <Link href={`/admin/calendario?dia=${c.dia}&cita=${encodeURIComponent(c.clave)}`} key={c.clave}>
                <span>
                  <b>{c.titulo}</b>
                  <small>{c.que}</small>
                </span>
                <em>{c.dia <= dia ? (c.hora ?? "Hoy") : verDia(c.dia, { day: "numeric", month: "short" })}</em>
              </Link>
            ))}
          </Bloque>
        )}
        {ve("/admin/gestion") && (
          <Bloque href="/admin/gestion" cifra={enMarcha.length} que={enMarcha.length === 1 ? "Proyecto en marcha" : "Proyectos en marcha"} nota="Desarrollos, pilotos y mantenimiento" vacio="No hay proyectos en marcha.">
            {enMarcha.slice(0, 5).map((p) => (
              <Link href={`/admin/gestion/${p.id}`} key={p.id}>
                <span>
                  <b>{p.nombre}</b>
                  <small>{[TIPO[p.tipo].nombre, p.empresa].filter(Boolean).join(" · ")}</small>
                </span>
                <em>{p.tareas ? `${Math.round((p.hechas / p.tareas) * 100)}%` : "Sin tareas"}</em>
              </Link>
            ))}
          </Bloque>
        )}
        {ve("/admin/leads") && (
          <Bloque href="/admin/leads" cifra={leads.filter((l) => !cerrada(l.stage)).length} que="Leads abiertos" nota="Sin ganar ni perder todavía" vacio="No hay leads todavía.">
            {leads.slice(0, 5).map((l) => (
              <Link href={`/admin/leads?id=${l.id}`} key={l.id}>
                <span>
                  <b>
                    {l.fullName}
                    {l.priority === "Alta" && <i title="Prioridad alta" />}
                  </b>
                  <small>{[l.source, verInstante(l.createdAt, corta)].filter(Boolean).join(" · ")}</small>
                </span>
                <em>{etapaDe(l.stage)}</em>
              </Link>
            ))}
          </Bloque>
        )}
        {ve("/admin/proyectos") && (
          <Bloque href="/admin/proyectos" cifra={proyectos.length} que={proyectos.length === 1 ? "Proyecto publicado" : "Proyectos publicados"} nota="En la página" vacio="No hay proyectos publicados.">
            {proyectos.slice(0, 3).map((p) => (
              <Link href="/admin/proyectos" key={p.id}>
                <Miniatura src={p.imageUrl} />
                <span>
                  <b>{p.title}</b>
                  <small>{p.techType}</small>
                </span>
              </Link>
            ))}
          </Bloque>
        )}
        {ve("/admin/news") && (
          <Bloque href="/admin/news" cifra={noticias.length} que={noticias.length === 1 ? "Publicación en el blog" : "Publicaciones en el blog"} nota="En la página" vacio="No hay publicaciones en el blog.">
            {noticias.slice(0, 3).map((n) => (
              <Link href="/admin/news" key={n.id}>
                <Miniatura src={n.imagen_portada} />
                <span>
                  <b>{n.titulo}</b>
                  <small>{verInstante(n.fecha_publicacion, corta)}</small>
                </span>
              </Link>
            ))}
          </Bloque>
        )}
      </div>
    </div>
  );
}

/** Una sección del panel: su color, su cifra y lo último que pasó en ella. */
function Bloque({ href, cifra, que, nota, vacio, children }: { href: string; cifra: number; que: string; nota: string; vacio: string; children: React.ReactNode[] }) {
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
      {children.length ? children : <p>{vacio}</p>}
    </section>
  );
}

function Miniatura({ src }: { src?: string }) {
  return <span className="pnl-bloque__foto">{src && <Image src={src} alt="" fill sizes="56px" className="object-cover" />}</span>;
}
