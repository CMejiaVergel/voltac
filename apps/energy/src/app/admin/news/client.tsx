"use client";

import * as React from "react";
import Image from "next/image";
import { Eye, Pencil, Plus, Trash2, X } from "lucide-react";
import { avisar, confirmar, confirmarConClave, mensajeDe } from "@voltac/core/dialogos";
import { verInstante } from "@voltac/core/fechas";
import { BotonIcono, Buscador, CAMPO, Campo, PieFormulario, Ventana, contiene } from "@voltac/core/piezas";
import { Portada } from "@voltac/core/panel/Portada";
import { cn } from "@/lib/utils";
import { bulkDeleteNewsEntries, bulkToggleNewsStatus, createNewsEntry, updateNewsEntry } from "./actions";
import { RichTextEditor } from "./RichTextEditor";

export interface Nota {
  id: number;
  titulo: string;
  slug: string;
  cuerpo: string;
  imagen_portada: string | null;
  temas: string[];
  fuentes: string | null;
  estado: number;
  fecha_creacion: string;
}

const enSlug = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

export default function BlogClient({ notas, temas }: { notas: Nota[]; temas: string[] }) {
  const [abrir, setAbrir] = React.useState<{ nota?: Nota } | null>(null);
  const [marcadas, setMarcadas] = React.useState<number[]>([]);
  const [busca, setBusca] = React.useState("");
  const [estado, setEstado] = React.useState("");
  const visibles = notas.filter((n) => (!estado || String(n.estado) === estado) && contiene(busca, n.titulo, ...n.temas));
  const elegidas = visibles.filter((n) => marcadas.includes(n.id));

  const publicar = (lista: Nota[], si: boolean) =>
    confirmar({
      titulo: lista.length === 1 ? (si ? `¿Publicar «${lista[0].titulo}»?` : `¿Pasar «${lista[0].titulo}» a borrador?`) : `¿${si ? "Publicar" : "Pasar a borrador"} ${lista.length} publicaciones?`,
      texto: si ? "Lo verá cualquiera que entre al blog." : "Deja de verse en la página, pero no se borra.",
      aceptar: si ? "Publicar" : "Pasar a borrador",
      hacer: async () => {
        const r = await bulkToggleNewsStatus(lista.map((n) => n.id), si);
        if (!r.success) return r.error;
        avisar(si ? "Publicado." : "Ya no sale en la página.");
        setMarcadas([]);
      },
    });
  const borrar = (lista: Nota[]) =>
    confirmarConClave({
      titulo: lista.length === 1 ? `¿Borrar «${lista[0].titulo}»?` : `¿Borrar ${lista.length} publicaciones?`,
      texto: "No se puede recuperar. Si solo quieres esconderlo, pásalo a borrador.",
      aceptar: "Borrar para siempre",
      hacer: async (clave) => {
        const r = await bulkDeleteNewsEntries(lista.map((n) => n.id), clave);
        if (!r.success) return r.error;
        avisar("Borrado.");
        setMarcadas([]);
      },
    });

  return (
    <div className="space-y-6">
      <div className="pnl-cartel flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-secondary">Blog</h1>
          <p className="text-secondary/60">Lo que se publica en la página sobre energía solar.</p>
        </div>
        <button type="button" onClick={() => setAbrir({})} className="inline-flex h-11 shrink-0 items-center gap-2 rounded-lg bg-primary px-6 text-sm font-semibold text-white"><Plus size={18} /> Nueva publicación</button>
      </div>

      <div className="pnl-filtrar flex flex-col gap-3 md:flex-row md:items-center">
        <Buscador valor={busca} alCambiar={setBusca} pista="Buscar por título o tema" />
        <select aria-label="Filtrar por estado" value={estado} onChange={(e) => setEstado(e.target.value)} className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground">
          <option value="">Todas</option>
          <option value="1">Publicadas</option>
          <option value="0">Borradores</option>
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
              <th className="p-4">Creada</th>
              <th className="p-4 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {visibles.length === 0 && <tr><td colSpan={5} className="px-6 py-14 text-center text-muted-foreground">{notas.length ? "No hay publicaciones con ese filtro." : "Todavía no hay publicaciones."}</td></tr>}
            {visibles.map((n) => (
              <tr key={n.id}>
                <td data-rol="marcar" className="p-4"><input type="checkbox" aria-label={`Elegir ${n.titulo}`} className="h-4 w-4 accent-primary" checked={marcadas.includes(n.id)} onChange={(e) => setMarcadas(e.target.checked ? [...marcadas, n.id] : marcadas.filter((x) => x !== n.id))} /></td>
                <td data-rol="titulo" className="p-4">
                  <button type="button" onClick={() => setAbrir({ nota: n })} className="flex items-center gap-3 text-left font-semibold text-foreground hover:underline">
                    <span className="relative h-12 w-16 shrink-0 overflow-hidden rounded bg-secondary/10">{n.imagen_portada && <Image src={n.imagen_portada} alt="" fill sizes="64px" className="object-cover" />}</span>
                    <span className="line-clamp-2">{n.titulo}</span>
                  </button>
                </td>
                <td data-rol="estado" className="p-4"><span className={cn("whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium", n.estado ? "border-green-200 bg-green-100 text-green-700" : "border-gray-200 bg-gray-100 text-gray-600")}>{n.estado ? "Publicada" : "Borrador"}</span></td>
                <td data-rol="clave" className="p-4 text-muted-foreground">{verInstante(n.fecha_creacion, { day: "numeric", month: "short", year: "numeric" })}</td>
                <td data-rol="acciones" className="p-4">
                  <div className="flex items-center justify-end gap-1.5">
                    <button type="button" onClick={() => void publicar([n], !n.estado)} className="mr-1 min-h-9 whitespace-nowrap rounded-lg border border-border px-3 text-sm font-semibold text-primary">{n.estado ? "A borrador" : "Publicar"}</button>
                    {n.estado === 1 && <a href={`/noticias/${n.slug}`} target="_blank" rel="noopener" title="Ver en la página" aria-label={`Ver ${n.titulo} en la página`} className="rounded-lg p-1.5 text-secondary hover:bg-secondary/10"><Eye size={18} /></a>}
                    <BotonIcono titulo={`Editar ${n.titulo}`} onClick={() => setAbrir({ nota: n })}><Pencil size={18} /></BotonIcono>
                    <BotonIcono titulo={`Borrar ${n.titulo}`} color="text-red-600 hover:bg-red-100" onClick={() => void borrar([n])}><Trash2 size={18} /></BotonIcono>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {abrir && <Formulario nota={abrir.nota} temas={temas} alCerrar={() => setAbrir(null)} />}
    </div>
  );
}

function Formulario({ nota: n, temas, alCerrar }: { nota?: Nota; temas: string[]; alCerrar: () => void }) {
  const [inicio] = React.useState(() => ({ titulo: n?.titulo ?? "", slug: n?.slug ?? "", cuerpo: n?.cuerpo ?? "", temas: n?.temas ?? [], fuentes: n?.fuentes ?? "" }));
  const [f, setF] = React.useState(inicio);
  const [tema, setTema] = React.useState("");
  const [foto, setFoto] = React.useState<File | string | null>(n?.imagen_portada ?? null);
  const [error, setError] = React.useState("");
  const [guardando, setGuardando] = React.useState(false);

  const sumarTema = () => {
    const t = tema.trim();
    if (t && !f.temas.includes(t)) setF({ ...f, temas: [...f.temas, t] });
    setTema("");
  };
  const guardar = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const publicar = ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value !== "borrador";
    if (!f.titulo.trim() || !f.slug || !f.cuerpo.trim()) return setError("Faltan el título, la dirección o el texto.");
    const datos = new FormData();
    datos.set("titulo", f.titulo.trim());
    datos.set("slug", f.slug);
    datos.set("cuerpo", f.cuerpo);
    datos.set("keywords", JSON.stringify(f.temas));
    datos.set("fuentes", f.fuentes);
    datos.set("estado", publicar ? "1" : "0");
    if (foto instanceof File) datos.set("file", foto);
    setGuardando(true);
    setError("");
    try {
      const r = n ? await updateNewsEntry(n.id, datos) : await createNewsEntry(datos);
      if (!r.success) throw new Error(r.error);
      avisar(!publicar ? "Guardado como borrador." : n?.estado ? "Cambios publicados." : "Publicado en la página.");
      alCerrar();
    } catch (x) {
      setError(mensajeDe(x));
      setGuardando(false);
    }
  };

  return (
    <Ventana titulo={n ? "Editar publicación" : "Nueva publicación"} detalle={n && (n.estado ? "Está en la página: lo que guardes se ve de una vez." : "Borrador: solo se ve aquí.")} cambios={JSON.stringify(f) !== JSON.stringify(inicio) || foto !== (n?.imagen_portada ?? null)} ancho="max-w-4xl" alCerrar={alCerrar}>
      <form onSubmit={(e) => void guardar(e)}>
        <div className="pnl-hoja-cuerpo space-y-5 p-6">
          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-5">
              <Campo rotulo="Título"><input value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value, slug: n ? f.slug : enSlug(e.target.value) })} className={CAMPO} /></Campo>
              <Campo rotulo="Dirección en la página"><input value={f.slug} onChange={(e) => setF({ ...f, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") })} className={CAMPO} /></Campo>
              <div>
                <Campo rotulo="Temas">
                  <input list="temas-del-blog" value={tema} onChange={(e) => setTema(e.target.value)} onBlur={sumarTema} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); sumarTema(); } }} placeholder="Escribe uno y pulsa Enter" className={CAMPO} />
                </Campo>
                <datalist id="temas-del-blog">{temas.map((t) => <option key={t} value={t} />)}</datalist>
                <div className="mt-2 flex flex-wrap gap-2">
                  {f.temas.map((t) => <button key={t} type="button" aria-label={`Quitar ${t}`} onClick={() => setF({ ...f, temas: f.temas.filter((x) => x !== t) })} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border px-3 text-sm">{t} <X size={14} /></button>)}
                </div>
              </div>
            </div>
            <Portada actual={typeof foto === "string" ? foto : null} alElegir={setFoto} alQuitar={() => setFoto(n?.imagen_portada ?? null)} />
          </div>
          <div>
            <span className="mb-1 block text-sm font-medium">Texto</span>
            <RichTextEditor content={f.cuerpo} onChange={(cuerpo) => setF((x) => ({ ...x, cuerpo }))} />
          </div>
          <Campo rotulo="Fuentes"><textarea rows={3} value={f.fuentes} onChange={(e) => setF({ ...f, fuentes: e.target.value })} placeholder="De dónde salieron los datos, con su enlace" className={CAMPO} /></Campo>
        </div>
        <PieFormulario
          guardando={guardando}
          texto={n?.estado ? "Guardar cambios" : "Publicar"}
          error={error}
          extra={<button type="submit" value="borrador" disabled={guardando} className="rounded-lg border border-border bg-white px-6 py-2 text-sm font-medium text-foreground disabled:opacity-70">{n?.estado ? "Pasar a borrador" : "Guardar borrador"}</button>}
        />
      </form>
    </Ventana>
  );
}
