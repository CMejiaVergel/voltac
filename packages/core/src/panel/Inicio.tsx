import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { hoy, sumarDias, verDia, verInstante } from "@voltac/core/fechas";
import { conPermiso } from "@voltac/core/permiso";
import { cerrada, etapaDe } from "@voltac/core/prospectos/etapas";
import { puedeAcceder } from "@voltac/core/roles";
import { Persona } from "./Persona";
import { colorDe } from "./secciones";
import { citasEntre } from "@voltac/core/calendario/leer";
import { getDB } from "@voltac/core/db";
import { TIPO, vivo } from "@voltac/core/gestion/comun";
import { listarProyectos } from "@voltac/core/gestion/proyectos";
import { pendientes } from "@voltac/core/avisos/pendientes";

/** Lo que ya se ve en la página: cada marca lo guarda con sus propias columnas. */
export interface Publicado {
  id: number;
  titulo: string;
  detalle: string;
  foto?: string | null;
}
type Paginas = { proyectos: () => Promise<Publicado[]>; noticias: () => Promise<Publicado[]> };

/** El inicio del panel: lo que hay que hacer hoy y lo último de cada sección. */
export async function Inicio({ notaProyectos, proyectos: publicados, noticias: articulos }: { notaProyectos: string } & Paginas) {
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
    ve("/admin/proyectos") ? publicados() : [],
    ve("/admin/news") ? articulos() : [],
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
          <Bloque href="/admin/gestion" cifra={enMarcha.length} que={enMarcha.length === 1 ? "Proyecto en marcha" : "Proyectos en marcha"} nota={notaProyectos} vacio="No hay proyectos en marcha.">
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
            {leads.filter((l) => !cerrada(l.stage)).slice(0, 5).map((l) => (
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
                <Miniatura src={p.foto} />
                <span>
                  <b>{p.titulo}</b>
                  <small>{p.detalle}</small>
                </span>
              </Link>
            ))}
          </Bloque>
        )}
        {ve("/admin/news") && (
          <Bloque href="/admin/news" cifra={noticias.length} que={noticias.length === 1 ? "Publicación en el blog" : "Publicaciones en el blog"} nota="En la página" vacio="No hay publicaciones en el blog.">
            {noticias.slice(0, 3).map((n) => (
              <Link href="/admin/news" key={n.id}>
                <Miniatura src={n.foto} />
                <span>
                  <b>{n.titulo}</b>
                  <small>{n.detalle}</small>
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

function Miniatura({ src }: { src?: string | null }) {
  return <span className="pnl-bloque__foto">{src && <Image src={src} alt="" fill sizes="56px" className="object-cover" />}</span>;
}
