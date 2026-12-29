"use client";

import * as React from "react";
import Image from "next/image";
import { Eye, Pencil, Plus, Trash2, X } from "lucide-react";
import { avisar, confirmar, confirmarConClave, mensajeDe } from "@voltac/core/dialogos";
import { BotonIcono, CAMPO, Campo, PieFormulario, Ventana } from "@voltac/core/piezas";
import { Portada } from "@voltac/core/panel/Portada";
import { cn } from "@/lib/utils";
import { borrarProyecto, guardarProyecto, publicarProyecto } from "./actions";
import { TIPOS, cifrasDe, enLista, falta, type Cifra, type Proyecto } from "./comun";

const verEn = (p: Proyecto) => (p.isPublished ? `/proyectos#caso-${p.id}` : `/proyectos?borrador=${p.id}`);

export default function ProyectosClient({ proyectos }: { proyectos: Proyecto[] }) {
  const [abrir, setAbrir] = React.useState<{ proyecto?: Proyecto } | null>(null);
  const [ver, setVer] = React.useState<"" | "publicados" | "borradores">("");
  const visibles = proyectos.filter((p) => !ver || (ver === "publicados") === !!p.isPublished);

  const alternar = async (p: Proyecto) => {
    const faltan = p.isPublished ? [] : falta(p);
    if (faltan.length) {
      avisar(`Para publicarlo falta ${enLista(faltan)}.`, "mal");
      return setAbrir({ proyecto: p });
    }
    await confirmar({
      titulo: p.isPublished ? "¿Quitarlo de la página?" : "¿Publicarlo en la página?",
      texto: p.isPublished ? "Queda aquí como borrador y se puede volver a publicar." : "Lo verá cualquiera que entre a Proyectos.",
      aceptar: p.isPublished ? "Ocultar" : "Publicar",
      hacer: async () => {
        const { error } = await publicarProyecto(p.id, !p.isPublished);
        if (error) return error;
        avisar(p.isPublished ? "Ya no sale en la página." : "Publicado.");
      },
    });
  };

  const borrar = (p: Proyecto) =>
    confirmarConClave({
      titulo: `¿Borrar «${p.title}»?`,
      texto: p.isPublished ? "Desaparece de la página y no se puede recuperar. Si solo quieres esconderlo, déjalo como borrador." : "No se puede recuperar.",
      aceptar: "Borrar para siempre",
      hacer: async (clave) => {
        const { error } = await borrarProyecto(p.id, clave);
        if (error) return error;
        avisar("Proyecto borrado.");
      },
    });

  return (
    <div className="space-y-6">
      <div className="pnl-cartel flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-secondary">Proyectos publicados</h1>
          <p className="mt-1 text-sm text-secondary/60">Los trabajos que se ven en la página. Primero en borrador; cuando esté completo, se publica.</p>
        </div>
        <button type="button" onClick={() => setAbrir({})} className="inline-flex h-11 shrink-0 items-center gap-2 rounded-lg bg-primary px-6 text-sm font-semibold text-white">
          <Plus size={18} /> Nuevo proyecto
        </button>
      </div>

      {proyectos.length > 0 && (
        <div className="pnl-segmentos flex w-fit overflow-hidden rounded-lg border border-border">
          {(["", "publicados", "borradores"] as const).map((v) => (
            <button key={v} type="button" aria-pressed={ver === v} onClick={() => setVer(v)} className={cn("px-4 py-2 text-sm font-medium transition-colors", ver === v ? "bg-secondary text-white" : "text-muted-foreground hover:bg-secondary/5")}>
              {v === "" ? "Todos" : v === "publicados" ? "Publicados" : "Borradores"}
            </button>
          ))}
        </div>
      )}

      {visibles.length === 0 ? (
        <p className="rounded-xl border-2 border-dashed border-border px-6 py-16 text-center text-muted-foreground">
          {proyectos.length === 0 ? "Todavía no hay proyectos. El primero puede ser uno que ya entregaron: qué pasaba, qué hicieron y qué cambió." : ver === "publicados" ? "No hay ninguno publicado." : "No hay borradores."}
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {visibles.map((p) => (
            <article key={p.id} className="pnl-proyecto overflow-hidden rounded-2xl border border-border bg-white">
              <button type="button" onClick={() => setAbrir({ proyecto: p })} aria-label={`Editar ${p.title}`} className="relative block h-48 bg-secondary/10">
                {p.imageUrl ? <Image src={p.imageUrl} alt="" fill sizes="(max-width: 768px) 100vw, 33vw" className="object-cover" /> : <span className="grid h-full place-items-center text-sm text-muted-foreground">Sin foto</span>}
              </button>
              <div className="space-y-1.5 p-5">
                <span className={cn("inline-block rounded-full border px-2.5 py-1 text-xs font-medium", p.isPublished ? "border-green-200 bg-green-100 text-green-700" : "border-gray-200 bg-gray-100 text-gray-600")}>{p.isPublished ? "Publicado" : "Borrador"}</span>
                <h2 className="text-lg font-bold leading-tight text-secondary">{p.title}</h2>
                {p.techType && <p className="text-sm text-muted-foreground">{p.techType}</p>}
                {!p.isPublished && falta(p).length > 0 && <p className="text-sm text-orange-700">Falta {enLista(falta(p))}.</p>}
              </div>
              <div className="mt-auto flex items-center gap-1 border-t border-border px-3 py-2">
                <button type="button" onClick={() => void alternar(p)} className="mr-auto min-h-11 rounded-lg px-3 text-sm font-semibold text-primary hover:bg-secondary/5">{p.isPublished ? "Ocultar" : "Publicar"}</button>
                <a href={verEn(p)} target="_blank" rel="noopener" title="Ver cómo queda" aria-label={`Ver cómo queda ${p.title}`} className="grid min-h-11 min-w-11 place-items-center rounded-lg text-secondary hover:bg-secondary/10"><Eye size={18} /></a>
                <BotonIcono titulo={`Editar ${p.title}`} className="grid min-h-11 min-w-11 place-items-center rounded-lg text-secondary hover:bg-secondary/10" onClick={() => setAbrir({ proyecto: p })}><Pencil size={18} /></BotonIcono>
                <BotonIcono titulo={`Borrar ${p.title}`} className="grid min-h-11 min-w-11 place-items-center rounded-lg text-red-600 hover:bg-red-100" onClick={() => void borrar(p)}><Trash2 size={18} /></BotonIcono>
              </div>
            </article>
          ))}
        </div>
      )}

      {abrir && <Formulario proyecto={abrir.proyecto} alCerrar={() => setAbrir(null)} />}
    </div>
  );
}

function Formulario({ proyecto: p, alCerrar }: { proyecto?: Proyecto; alCerrar: () => void }) {
  const [inicio] = React.useState(() => ({ title: p?.title ?? "", techType: p?.techType ?? "", challenge: p?.challenge ?? "", solution: p?.solution ?? "", cifras: cifrasDe(p?.metrics ?? null) }));
  const [f, setF] = React.useState(inicio);
  /** Una foto nueva, la que ya tenía o ninguna. */
  const [foto, setFoto] = React.useState<File | string | null>(p?.imageUrl ?? null);
  const [error, setError] = React.useState("");
  const [guardando, setGuardando] = React.useState(false);
  const pon = (campo: "title" | "techType" | "challenge" | "solution") => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setF({ ...f, [campo]: e.target.value });
    setError("");
  };
  const ponCifra = (i: number, cambio: Partial<Cifra>) => setF({ ...f, cifras: f.cifras.map((c, j) => (j === i ? { ...c, ...cambio } : c)) });
  const tipos = f.techType && !TIPOS.includes(f.techType) ? [f.techType, ...TIPOS] : TIPOS;

  const guardar = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const publicar = ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value !== "borrador";
    const faltan = publicar ? falta({ ...f, imageUrl: foto }) : [];
    if (faltan.length) return setError(`Para publicarlo falta ${enLista(faltan)}.`);

    const datos = new FormData();
    for (const campo of ["title", "techType", "challenge", "solution"] as const) datos.set(campo, f[campo]);
    datos.set("metrics", JSON.stringify(f.cifras));
    datos.set("publicar", publicar ? "1" : "0");
    if (foto instanceof File) datos.set("foto", foto);
    if (!foto) datos.set("sinFoto", "1");
    setGuardando(true);
    setError("");
    try {
      const r = await guardarProyecto(p?.id ?? null, datos);
      if (r.error) throw new Error(r.error);
      avisar(!publicar ? "Guardado como borrador." : p?.isPublished ? "Cambios publicados." : "Publicado en la página.");
      alCerrar();
    } catch (e) {
      setError(mensajeDe(e));
      setGuardando(false);
    }
  };

  return (
    <Ventana titulo={p ? "Editar proyecto" : "Nuevo proyecto"} detalle={p && (p.isPublished ? "Está en la página: lo que guardes se ve de una vez." : "Borrador: solo se ve aquí.")} cambios={JSON.stringify(f) !== JSON.stringify(inicio) || foto !== (p?.imageUrl ?? null)} alCerrar={alCerrar}>
      <form onSubmit={(e) => void guardar(e)}>
        <div className="pnl-hoja-cuerpo space-y-5 p-6">
          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-5">
              <Campo rotulo="Título"><input required maxLength={160} value={f.title} onChange={pon("title")} placeholder="Ej.: El almacén de una metalmecánica, en el celular" className={CAMPO} /></Campo>
              <Campo rotulo="Qué se hizo">
                <select value={f.techType} onChange={pon("techType")} className={CAMPO}>
                  <option value="">Elige una</option>
                  {tipos.map((t) => <option key={t}>{t}</option>)}
                </select>
              </Campo>
            </div>
            <Portada actual={typeof foto === "string" ? foto : null} alElegir={setFoto} alQuitar={() => setFoto(null)} />
          </div>
          <Campo rotulo="Qué estaba costando tiempo"><textarea rows={4} value={f.challenge} onChange={pon("challenge")} className={CAMPO} /></Campo>
          <Campo rotulo="Qué hicimos"><textarea rows={4} value={f.solution} onChange={pon("solution")} className={CAMPO} /></Campo>

          <fieldset>
            <legend className="mb-1 text-sm font-medium">Qué cambió, en cifras</legend>
            <p className="mb-3 text-sm text-muted-foreground">Solo cifras medidas y que el cliente deje contar. Sin ninguna, el proyecto sale igual.</p>
            <div className="space-y-2">
              {f.cifras.map((c, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input aria-label="La cifra" value={c.value} onChange={(e) => ponCifra(i, { value: e.target.value })} placeholder="12 min" className={cn(CAMPO, "max-w-32")} />
                  <input aria-label="Qué mide" value={c.label} onChange={(e) => ponCifra(i, { label: e.target.value })} placeholder="en entregar una herramienta" className={CAMPO} />
                  <BotonIcono titulo="Quitar esta cifra" className="grid min-h-11 min-w-11 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-secondary/10" onClick={() => setF({ ...f, cifras: f.cifras.filter((_, j) => j !== i) })}><X size={18} /></BotonIcono>
                </div>
              ))}
            </div>
            {f.cifras.length < 4 && (
              <button type="button" onClick={() => setF({ ...f, cifras: [...f.cifras, { label: "", value: "" }] })} className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary"><Plus size={16} /> Agregar una cifra</button>
            )}
          </fieldset>
        </div>
        <PieFormulario
          guardando={guardando}
          texto={p?.isPublished ? "Guardar cambios" : "Publicar"}
          error={error}
          extra={<button type="submit" value="borrador" disabled={guardando} className="rounded-lg border border-border bg-white px-6 py-2 text-sm font-medium text-foreground disabled:opacity-70">{p?.isPublished ? "Pasar a borrador" : "Guardar borrador"}</button>}
        />
      </form>
    </Ventana>
  );
}
