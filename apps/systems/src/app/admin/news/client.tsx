"use client";

import * as React from "react";
import Image from "next/image";
import { Eye, Pencil, Plus, Trash2, X } from "lucide-react";
import { avisar, confirmar, confirmarConClave, mensajeDe } from "@voltac/core/dialogos";
import { verInstante } from "@voltac/core/fechas";
import { BotonIcono, Buscador, CAMPO, Campo, PieFormulario, Ventana, contiene } from "@voltac/core/piezas";
import { Portada } from "@/components/panel/Portada";
import { etiquetasDe } from "@/lib/noticias";
import { cn } from "@/lib/utils";
import { RichTextEditor } from "./RichTextEditor";
import { borrarNoticias, guardarNoticia, publicarNoticias } from "./actions";
import { COLOR, aCampo, conTexto, direccion, estadoDe, type Estado, type Noticia } from "./comun";

const SITIO = "voltac.com.co/noticias/";
const verEn = (n: Noticia) => `/noticias/${n.slug}${estadoDe(n) === "Publicada" ? "" : "?borrador=1"}`;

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
      titulo: si ? (cuales.length === 1 ? "¿Publicarla ya?" : `¿Publicar ${cuales.length} noticias ya?`) : cuales.length === 1 ? "¿Pasarla a borrador?" : `¿Pasar ${cuales.length} noticias a borrador?`,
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
      titulo: cuales.length === 1 ? `¿Borrar «${cuales[0].titulo}»?` : `¿Borrar ${cuales.length} noticias?`,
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
          <h1 className="text-3xl font-black tracking-tight text-secondary">Noticias</h1>
          <p className="text-secondary/60">Se escriben en borrador, se revisan como van a quedar y se publican hoy o el día que elijas.</p>
        </div>
        <button type="button" onClick={() => setAbrir({})} className="inline-flex h-11 shrink-0 items-center gap-2 rounded-lg bg-primary px-6 text-sm font-semibold text-white">
          <Plus size={18} /> Nueva noticia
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
              <th className="p-4">Noticia</th>
              <th className="p-4">Estado</th>
              <th className="p-4">Fecha</th>
              <th className="p-4">Lecturas</th>
              <th className="p-4 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {visibles.length === 0 && (
              <tr><td colSpan={6} className="px-6 py-14 text-center text-muted-foreground">{noticias.length === 0 ? "Todavía no hay noticias. Una buena primera: algo que aprendieron en un proyecto y que le sirva a otra empresa." : "Ninguna coincide."}</td></tr>
            )}
            {visibles.map((n) => {
              const e = estadoDe(n);
              return (
                <tr key={n.id}>
                  <td data-rol="marcar" className="p-4"><input type="checkbox" aria-label={`Elegir ${n.titulo}`} className="h-4 w-4 accent-primary" checked={marcadas.includes(n.id)} onChange={(ev) => setMarcadas(ev.target.checked ? [...marcadas, n.id] : marcadas.filter((x) => x !== n.id))} /></td>
                  <td data-rol="titulo" className="p-4">
                    <button type="button" onClick={() => setAbrir({ noticia: n })} className="flex items-center gap-3 text-left font-semibold text-foreground hover:underline">
                      <span className="relative h-12 w-16 shrink-0 overflow-hidden rounded bg-secondary/10">{n.imagen_portada && <Image src={n.imagen_portada} alt="" fill sizes="64px" className="object-cover" />}</span>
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

function Formulario({ noticia: n, etiquetas, alCerrar }: { noticia?: Noticia; etiquetas: string[]; alCerrar: () => void }) {
  const estado = n ? estadoDe(n) : "Borrador";
  const [inicio] = React.useState(() => ({
    titulo: n?.titulo ?? "",
    slug: n?.slug ?? "",
    cuerpo: n?.cuerpo ?? "",
    fuentes: n?.fuentes ?? "",
    keywords: etiquetasDe(n?.keywords ?? null),
    fecha: n && estado !== "Borrador" ? aCampo(n.fecha_publicacion) : "",
  }));
  const [f, setF] = React.useState(inicio);
  const [foto, setFoto] = React.useState<File | string | null>(n?.imagen_portada ?? null);
  const [etiqueta, setEtiqueta] = React.useState("");
  const [error, setError] = React.useState("");
  const [guardando, setGuardando] = React.useState(false);
  const lista = React.useId();
  const pon = (campo: "slug" | "fuentes" | "fecha") => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [campo]: e.target.value });

  const alFuturo = !!f.fecha && +new Date(`${f.fecha}:00-05:00`) > Date.now();
  const agregar = () => {
    const nueva = etiqueta.trim();
    if (nueva && !f.keywords.includes(nueva)) setF({ ...f, keywords: [...f.keywords, nueva] });
    setEtiqueta("");
  };

  const guardar = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const publicar = ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value !== "borrador";
    if (publicar && !conTexto(f.cuerpo)) return setError("Para publicarla falta el texto.");

    const datos = new FormData();
    datos.set("titulo", f.titulo);
    datos.set("slug", f.slug);
    datos.set("cuerpo", f.cuerpo);
    datos.set("fuentes", f.fuentes);
    datos.set("keywords", JSON.stringify(etiqueta.trim() ? [...f.keywords, etiqueta.trim()] : f.keywords));
    datos.set("fecha", f.fecha);
    datos.set("publicar", publicar ? "1" : "0");
    if (foto instanceof File) datos.set("foto", foto);
    if (!foto) datos.set("sinFoto", "1");
    setGuardando(true);
    setError("");
    try {
      const r = await guardarNoticia(n?.id ?? null, datos);
      if (r.error) throw new Error(r.error);
      avisar(!publicar ? "Guardada como borrador." : alFuturo ? "Programada. Sale sola en esa fecha." : estado === "Publicada" ? "Cambios publicados." : "Publicada en la página.");
      alCerrar();
    } catch (e) {
      setError(mensajeDe(e));
      setGuardando(false);
    }
  };

  return (
    <Ventana
      titulo={n ? "Editar noticia" : "Nueva noticia"}
      detalle={n && (estado === "Publicada" ? "Está en la página: lo que guardes se ve de una vez." : estado === "Programada" ? "Todavía no sale en la página." : "Borrador: solo se ve aquí.")}
      ancho="max-w-5xl"
      cambios={JSON.stringify(f) !== JSON.stringify(inicio) || foto !== (n?.imagen_portada ?? null)}
      alCerrar={alCerrar}
    >
      <form onSubmit={(e) => void guardar(e)}>
        <div className="pnl-hoja-cuerpo space-y-5 p-6">
          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-5">
              <Campo rotulo="Título">
                <input
                  required
                  maxLength={200}
                  value={f.titulo}
                  onChange={(e) => setF({ ...f, titulo: e.target.value, slug: n || (f.slug && f.slug !== direccion(f.titulo)) ? f.slug : direccion(e.target.value) })}
                  placeholder="Ej.: Cómo marcar una herramienta para que no se pierda"
                  className={CAMPO}
                />
              </Campo>
              <div>
                <Campo rotulo="Dirección en la página"><input value={f.slug} onChange={pon("slug")} onBlur={() => setF((x) => ({ ...x, slug: direccion(x.slug) || direccion(x.titulo) }))} className={CAMPO} autoCapitalize="none" spellCheck={false} /></Campo>
                <p className={cn("mt-1 break-all text-sm", estado === "Publicada" && f.slug !== inicio.slug ? "font-medium text-orange-700" : "text-muted-foreground")}>
                  {estado === "Publicada" && f.slug !== inicio.slug ? "Los enlaces que ya compartiste van a dejar de abrir." : `${SITIO}${direccion(f.slug) || "…"}`}
                </p>
              </div>
              <div>
                <Campo rotulo="Etiquetas">
                  <span className="flex gap-2">
                    <input
                      list={lista}
                      value={etiqueta}
                      onChange={(e) => setEtiqueta(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key !== "Enter") return;
                        e.preventDefault();
                        agregar();
                      }}
                      placeholder="Escribe una"
                      className={CAMPO}
                    />
                    <button type="button" onClick={agregar} disabled={!etiqueta.trim()} className="shrink-0 rounded-lg border border-border px-4 text-sm font-semibold text-foreground disabled:opacity-50">Agregar</button>
                  </span>
                </Campo>
                <datalist id={lista}>{etiquetas.filter((t) => !f.keywords.includes(t)).map((t) => <option key={t} value={t} />)}</datalist>
                {f.keywords.length > 0 && (
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {f.keywords.map((k) => (
                      <li key={k} className="flex items-center rounded-full bg-secondary/10 pl-3 text-sm text-foreground">
                        {k}
                        <button type="button" aria-label={`Quitar ${k}`} onClick={() => setF({ ...f, keywords: f.keywords.filter((x) => x !== k) })} className="grid h-9 w-9 place-items-center"><X size={14} /></button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
            <Portada actual={typeof foto === "string" ? foto : null} alElegir={setFoto} alQuitar={() => setFoto(null)} />
          </div>

          <div>
            <span className="mb-1 block text-sm font-medium">Texto</span>
            <RichTextEditor content={f.cuerpo} onChange={(cuerpo) => setF((x) => ({ ...x, cuerpo }))} />
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <Campo rotulo="Fuentes, si citas a alguien"><textarea rows={3} value={f.fuentes} onChange={pon("fuentes")} className={CAMPO} /></Campo>
            <div>
              <Campo rotulo="Cuándo sale"><input type="datetime-local" value={f.fecha} onChange={pon("fecha")} className={CAMPO} /></Campo>
              <p className="mt-1 text-sm text-muted-foreground">{alFuturo ? "Queda programada y sale sola a esa hora." : "Vacío: sale apenas la publiques. Con una fecha futura, queda programada."}</p>
            </div>
          </div>
        </div>
        <PieFormulario
          guardando={guardando}
          texto={alFuturo ? "Programar" : estado === "Publicada" ? "Guardar cambios" : "Publicar"}
          error={error}
          extra={<button type="submit" value="borrador" disabled={guardando} className="rounded-lg border border-border bg-white px-6 py-2 text-sm font-medium text-foreground disabled:opacity-70">{estado === "Borrador" ? "Guardar borrador" : "Pasar a borrador"}</button>}
        />
      </form>
    </Ventana>
  );
}
