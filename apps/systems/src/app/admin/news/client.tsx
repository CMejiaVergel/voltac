"use client";

import * as React from "react";
import Image from "next/image";
import { Eye, Pencil, Plus, Trash2 } from "lucide-react";
import { avisar, confirmar, confirmarConClave } from "@voltac/core/dialogos";
import { verInstante } from "@voltac/core/fechas";
import { BotonIcono, Buscador, contiene } from "@voltac/core/piezas";
import "@/components/panel/editor.css";
import { tonoDe } from "@/lib/articulo/tonos";
import { etiquetasDe } from "@/lib/noticias";
import { cn } from "@/lib/utils";
import { borrarNoticias, publicarNoticias } from "./actions";
import { COLOR, estadoDe, type Estado, type Noticia } from "./comun";
import { Formulario } from "./Formulario";

const verEn = (n: Noticia) => `/blog/${n.slug}${estadoDe(n) === "Publicada" ? "" : "?borrador=1"}`;

export default function NoticiasClient({ noticias }: { noticias: Noticia[] }) {
  const [abrir, setAbrir] = React.useState<{ noticia?: Noticia } | null>(null);
  const [busca, setBusca] = React.useState("");
  const [estado, setEstado] = React.useState<"" | Estado>("");
  const [marcadas, setMarcadas] = React.useState<number[]>([]);

  const visibles = noticias.filter((n) => contiene(busca, n.titulo, n.slug, ...etiquetasDe(n.keywords)) && (!estado || estadoDe(n) === estado));
  const elegidas = visibles.filter((n) => marcadas.includes(n.id));
  const etiquetas = [...new Set(noticias.flatMap((n) => etiquetasDe(n.keywords)))].sort();

  const publicar = (cuales: Noticia[], si: boolean) =>
    confirmar({
      titulo: si ? (cuales.length === 1 ? "¿Publicarla ya?" : `¿Publicar ${cuales.length} publicaciones ya?`) : cuales.length === 1 ? "¿Pasarla a borrador?" : `¿Pasar ${cuales.length} publicaciones a borrador?`,
      texto: si ? "Sale en la página con la fecha de hoy." : "Deja de verse en la página. Se puede volver a publicar.",
      aceptar: si ? "Publicar" : "Pasar a borrador",
      hacer: async () => {
        const { error } = await publicarNoticias(cuales.map((n) => n.id), si);
        if (error) return error;
        setMarcadas([]);
        avisar(si ? "Publicado." : "Ya no se ve en la página.");
      },
    });

  const borrar = (cuales: Noticia[]) =>
    confirmarConClave({
      titulo: cuales.length === 1 ? `¿Borrar «${cuales[0].titulo}»?` : `¿Borrar ${cuales.length} publicaciones?`,
      texto: "No se puede recuperar. Si solo quieres esconderla, pásala a borrador.",
      aceptar: "Borrar para siempre",
      hacer: async (clave) => {
        const { error } = await borrarNoticias(cuales.map((n) => n.id), clave);
        if (error) return error;
        setMarcadas([]);
        avisar("Borrado.");
      },
    });

  return (
    <div className="space-y-6">
      <div className="pnl-cartel flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-secondary">Blog</h1>
          <p className="text-secondary/60">Se escriben en borrador, se revisan como van a quedar y se publican hoy o el día que elijas.</p>
        </div>
        <button type="button" onClick={() => setAbrir({})} className="inline-flex h-11 shrink-0 items-center gap-2 rounded-lg bg-primary px-6 text-sm font-semibold text-white">
          <Plus size={18} /> Nueva publicación
        </button>
      </div>

      <div className="pnl-filtrar flex flex-col gap-3 md:flex-row md:items-center">
        <Buscador valor={busca} alCambiar={setBusca} pista="Buscar por título o etiqueta" />
        <select aria-label="Filtrar por estado" value={estado} onChange={(e) => setEstado(e.target.value as Estado)} className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground">
          <option value="">Todos los estados</option>
          {Object.keys(COLOR).map((e) => <option key={e}>{e}</option>)}
        </select>
      </div>

      <div className="pnl-marco overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
        {elegidas.length > 0 && (
          <div className="pnl-seleccion flex flex-wrap items-center gap-2 px-4 py-3">
            <span className="mr-auto text-sm font-bold">{elegidas.length === 1 ? "1 elegida" : `${elegidas.length} elegidas`}</span>
            <button type="button" onClick={() => void publicar(elegidas, true)} className="h-9 rounded-lg bg-primary px-4 text-sm font-semibold text-white">Publicar</button>
            <button type="button" onClick={() => void publicar(elegidas, false)} className="h-9 rounded-lg border border-border bg-white px-4 text-sm font-semibold text-foreground">A borrador</button>
            <button type="button" onClick={() => void borrar(elegidas)} className="inline-flex h-9 items-center gap-2 rounded-lg bg-red-600 px-4 text-sm font-semibold text-white"><Trash2 size={15} /> Borrar</button>
          </div>
        )}
        <table className="pnl-tabla w-full text-left text-sm">
          <thead className="border-b border-border text-xs font-medium text-muted-foreground">
            <tr>
              <th className="w-12 p-4"><input type="checkbox" aria-label="Elegir todas" className="h-4 w-4 accent-primary" checked={visibles.length > 0 && elegidas.length === visibles.length} onChange={(e) => setMarcadas(e.target.checked ? visibles.map((n) => n.id) : [])} /></th>
              <th className="p-4">Publicación</th>
              <th className="p-4">Estado</th>
              <th className="p-4">Fecha</th>
              <th className="p-4">Lecturas</th>
              <th className="p-4 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {visibles.length === 0 && (
              <tr><td colSpan={6} className="px-6 py-14 text-center text-muted-foreground">{noticias.length === 0 ? "Todavía no hay publicaciones. Una buena primera: algo que aprendieron en un proyecto y que le sirva a otra empresa." : "Ninguna coincide."}</td></tr>
            )}
            {visibles.map((n) => {
              const e = estadoDe(n);
              return (
                <tr key={n.id}>
                  <td data-rol="marcar" className="p-4"><input type="checkbox" aria-label={`Elegir ${n.titulo}`} className="h-4 w-4 accent-primary" checked={marcadas.includes(n.id)} onChange={(ev) => setMarcadas(ev.target.checked ? [...marcadas, n.id] : marcadas.filter((x) => x !== n.id))} /></td>
                  <td data-rol="titulo" className="p-4">
                    <button type="button" onClick={() => setAbrir({ noticia: n })} className="flex items-center gap-3 text-left font-semibold text-foreground hover:underline">
                      <span className="relative h-12 w-16 shrink-0 overflow-hidden rounded" style={{ background: tonoDe(n.tono).fondo }}>{n.imagen_portada && <Image src={n.imagen_portada} alt="" fill sizes="64px" className="object-cover" />}</span>
                      <span className="line-clamp-2">{n.titulo}</span>
                    </button>
                  </td>
                  <td data-rol="estado" className="p-4"><span className={cn("whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium", COLOR[e])}>{e}</span></td>
                  <td data-rol="clave" className="p-4 text-muted-foreground">{e === "Borrador" ? `Creada el ${verInstante(n.fecha_creacion, { day: "numeric", month: "short" })}` : e === "Programada" ? `Sale el ${verInstante(n.fecha_publicacion)}` : verInstante(n.fecha_publicacion, { day: "numeric", month: "short", year: "numeric" })}</td>
                  <td data-t="Lecturas" className="p-4 tabular-nums">{e === "Publicada" ? n.lecturas : "—"}</td>
                  <td data-rol="acciones" className="p-4">
                    <div className="flex items-center justify-end gap-1.5">
                      <button type="button" onClick={() => void publicar([n], e !== "Publicada")} className="mr-1 min-h-9 whitespace-nowrap rounded-lg border border-border px-3 text-sm font-semibold text-primary hover:bg-secondary/5">{e === "Publicada" ? "A borrador" : "Publicar"}</button>
                      <a href={verEn(n)} target="_blank" rel="noopener" title="Ver cómo queda" aria-label={`Ver cómo queda ${n.titulo}`} className="rounded-lg p-1.5 text-secondary hover:bg-secondary/10"><Eye size={16} /></a>
                      <BotonIcono titulo={`Editar ${n.titulo}`} onClick={() => setAbrir({ noticia: n })}><Pencil size={16} /></BotonIcono>
                      <BotonIcono titulo={`Borrar ${n.titulo}`} color="text-red-600 hover:bg-red-100" onClick={() => void borrar([n])}><Trash2 size={16} /></BotonIcono>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {abrir && <Formulario noticia={abrir.noticia} etiquetas={etiquetas} alCerrar={() => setAbrir(null)} />}
    </div>
  );
}
