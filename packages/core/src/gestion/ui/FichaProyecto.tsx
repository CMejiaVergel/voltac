"use client";

import * as React from "react";
import Link from "next/link";
import { CalendarRange, ChevronLeft, Diamond, FileSignature, Package, Stamp, SunMedium, KanbanSquare, MoveHorizontal, NotebookPen, Pencil, Plus, Ticket as Dibujo, Trash2, UserPlus, Users } from "lucide-react";
import { avisar, confirmar, confirmarConClave, preguntar } from "@voltac/core/dialogos";
import { diasHasta, hoy, sumarDias, verDia } from "@voltac/core/fechas";
import { CAMPO, Campo, PieFormulario, Ventana } from "@voltac/core/piezas";
import { cuantos } from "@voltac/core/texto";
import { COLOR_PRIORIDAD, ESTADOS_PROYECTO, ESTADOS_TAREA, PRIORIDADES, TIPO, type EstadoTarea, type Tarea } from "@voltac/core/gestion/comun";
import type { leerProyecto } from "@voltac/core/gestion/proyectos";
import { cn } from "@voltac/core/utils";
import { anotarProyecto, borrarProyecto, borrarTarea, borrarUsuario, correrCronograma, guardarProyecto, guardarTarea, guardarUsuario, marcarTarea } from "./acciones";
import { Cotizacion, Materiales, Sistema, Tramites, type DatosSolar } from "../solar/Solar";
import { Tickets } from "./Gestion";
import { Bitacora } from "./FichaTicket";
import { FormularioProyecto } from "./FormularioProyecto";
import { FormularioTicket } from "./FormularioTicket";
import "@voltac/core/panel/gestion.css";

type Datos = NonNullable<Awaited<ReturnType<typeof leerProyecto>>>;
type Usuario = Datos["usuarios"][number];
const PARTES = [
  { clave: "cronograma", nombre: "Cronograma", icono: CalendarRange },
  { clave: "sistema", nombre: "Sistema", icono: SunMedium },
  { clave: "materiales", nombre: "Materiales", icono: Package },
  { clave: "cotizacion", nombre: "Cotización", icono: FileSignature },
  { clave: "tramites", nombre: "Trámites", icono: Stamp },
  { clave: "tablero", nombre: "Tablero", icono: KanbanSquare },
  { clave: "tickets", nombre: "Tickets", icono: Dibujo },
  { clave: "usuarios", nombre: "Usuarios", icono: Users },
  { clave: "bitacora", nombre: "Bitácora", icono: NotebookPen },
] as const;
type Parte = (typeof PARTES)[number]["clave"];
/** Una instalación no tiene usuarios de software; un software no lleva materiales ni trámites. */
const SOLO_SOLAR = new Set<Parte>(["sistema", "materiales", "cotizacion", "tramites"]);
const parteDe = (v: string | undefined, solar: boolean): Parte => PARTES.find((x) => x.clave === v && (solar || !SOLO_SOLAR.has(x.clave)))?.clave ?? "cronograma";
const corto = { day: "numeric", month: "short" } as const;

const hacer = async (trabajo: Promise<{ error?: string }>, dicho: string) => {
  const { error } = await trabajo.catch(() => ({ error: "No hay conexión. Intenta de nuevo." }));
  avisar(error ?? dicho, error ? "mal" : "bien");
  return !error;
};

export function FichaProyecto({ proyecto: p, tareas, tickets, usuarios, notas, empresas, abrir, solar, ver }: Datos & { empresas: { id: number; nombre: string }[]; abrir: number | null; solar?: DatosSolar | null; ver?: string }) {
  const [parte, setParte] = React.useState<Parte>(() => parteDe(ver, !!solar));
  const [editar, setEditar] = React.useState(false);
  const [ticket, setTicket] = React.useState(false);
  const [tarea, setTarea] = React.useState<{ tarea?: Tarea; etapa?: number; clase?: Tarea["clase"] } | null>(() => {
    const t = tareas.find((x) => x.id === abrir);
    return t ? { tarea: t } : null;
  });
  const [usuario, setUsuario] = React.useState<{ usuario?: Usuario } | null>(null);
  const t = TIPO[p.tipo];
  const cosas = tareas.filter((x) => x.clase !== "etapa");
  const hechas = cosas.filter((x) => x.estado === "hecha").length;
  const atrasadas = cosas.filter((x) => x.estado !== "hecha" && x.termina && x.termina < hoy()).length;
  const quedan = p.termina ? diasHasta(p.termina) : null;
  const abiertos = tickets.filter((k) => k.estado !== "resuelto").length;

  const correr = async () => {
    const dias = await preguntar({ titulo: "¿Cuántos días se corre el cronograma?", texto: "Lo que ya está hecho no se mueve. Con un número negativo, se adelanta.", aceptar: "Seguir", campo: { etiqueta: "Días", valor: "7" } });
    if (dias === null) return;
    await preguntar({ titulo: "¿Desde qué fecha?", texto: "Vacío, se mueve todo lo que falta, con el inicio del proyecto.", aceptar: "Correr", campo: { etiqueta: "Desde", tipo: "date", valor: hoy(), vacio: true }, hacer: async (desde) => (await correrCronograma(p.id, Number(dias), desde || null)).error });
  };
  const borrar = () => confirmarConClave({ titulo: `¿Borrar «${p.nombre}»?`, texto: solar ? "Se borran sus tareas, sus materiales, sus trámites y su bitácora; las cotizaciones siguen en Contabilidad y los tickets quedan sin proyecto. Si solo terminó, márcalo como terminado." : "Se borran sus tareas, sus usuarios y su bitácora; los tickets quedan sin proyecto. Si solo terminó, márcalo como terminado.", aceptar: "Borrar para siempre", hacer: async (clave) => (await borrarProyecto(p.id, clave))?.error });

  return (
    <div className="space-y-6" style={{ "--sec": t.fondo, "--sec-tinta": t.tinta } as React.CSSProperties}>
      <div className="pnl-cartel ges-cartel">
        <Link href="/admin/gestion" className="pnl-atras pnl-solo-ancho"><ChevronLeft size={18} /> Proyectos</Link>
        <div className="ges-cartel__fila">
          <div>
            <h1>{p.nombre}</h1>
            <p>{[t.nombre, p.empresa ?? "Interno", p.producto].filter(Boolean).join(" · ")}</p>
          </div>
          <div className="ges-cartel__botones">
            <select aria-label="Estado del proyecto" value={p.estado} onChange={(e) => void hacer(guardarProyecto(p.id, { estado: e.target.value }), "Estado cambiado.")}>{Object.entries(ESTADOS_PROYECTO).map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select>
            <button type="button" onClick={() => setEditar(true)} className="bg-primary px-5"><Pencil size={17} /> Editar</button>
          </div>
        </div>
      </div>
      <div className="pnl-pestanas">
        <nav aria-label="Partes del proyecto">
          {PARTES.filter((x) => (solar ? x.clave !== "usuarios" : !SOLO_SOLAR.has(x.clave))).map(({ clave, nombre, icono: Icono }) => <button key={clave} type="button" aria-current={parte === clave ? "page" : undefined} onClick={() => setParte(clave)} className="flex items-center"><Icono size={18} /> {nombre}{clave === "tickets" && abiertos > 0 && ` (${abiertos})`}</button>)}
        </nav>
      </div>

      <div className="pnl-cifras grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="p-4"><p className="text-xs">Avance</p><p className="mt-1 text-xl font-bold">{cosas.length ? Math.round((hechas / cosas.length) * 100) : 0}%</p><p className="text-xs">{hechas} de {cuantos(cosas.length, "tarea", "tareas")}</p></div>
        <div className="p-4"><p className="text-xs">Atrasadas</p><p className={cn("mt-1 text-xl font-bold", atrasadas > 0 && "text-red-700")}>{atrasadas}</p></div>
        <div className="p-4"><p className="text-xs">Tickets abiertos</p><p className="mt-1 text-xl font-bold">{abiertos}</p></div>
        <div className="p-4"><p className="text-xs">{quedan === null ? "Fecha final" : quedan < 0 ? "Debía terminar" : "Termina"}</p><p className="mt-1 text-xl font-bold">{p.termina ? verDia(p.termina) : "Sin fecha"}</p>{quedan !== null && quedan >= 0 && <p className="text-xs">{quedan === 0 ? "Hoy" : `En ${cuantos(quedan, "día", "días")}`}</p>}</div>
      </div>
      {p.objetivo && <p className="ges-objetivo">{p.objetivo}</p>}

      {(parte === "cronograma" || parte === "tablero") && (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setTarea({})} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-white"><Plus size={18} /> Tarea</button>
          <button type="button" onClick={() => setTarea({ clase: "hito" })} className="ges-suelto"><Diamond size={17} /> Hito</button>
          <button type="button" onClick={() => setTarea({ clase: "etapa" })} className="ges-suelto"><Plus size={17} /> Etapa</button>
          {parte === "cronograma" && cosas.length > 0 && <button type="button" onClick={() => void correr()} className="ges-suelto"><MoveHorizontal size={17} /> Correr fechas</button>}
        </div>
      )}
      {parte === "cronograma" && <Cronograma tareas={tareas} color={t} alAbrir={(x) => setTarea({ tarea: x })} />}
      {parte === "tablero" && <Tablero tareas={cosas} alAbrir={(x) => setTarea({ tarea: x })} />}
      {solar && parte === "sistema" && <Sistema ficha={solar.ficha} tipo={p.tipo} />}
      {solar && parte === "materiales" && <Materiales gestion={p.id} {...solar} />}
      {solar && parte === "cotizacion" && <Cotizacion {...solar} />}
      {solar && parte === "tramites" && <Tramites gestion={p.id} tramites={solar.tramites} />}
      {parte === "tickets" && (
        <>
          <button type="button" onClick={() => setTicket(true)} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-white"><Plus size={18} /> Nuevo ticket</button>
          <Tickets tickets={tickets} proyectos={[p]} empresas={empresas} enProyecto />
        </>
      )}
      {parte === "usuarios" && (
        <section className="ges-caja">
          <header><h2>Quiénes lo usan</h2><button type="button" onClick={() => setUsuario({})}><UserPlus size={17} /> Agregar</button></header>
          {usuarios.length === 0 && <p>Anota a las personas del cliente que usan el software: así se sabe quién reporta y a quién capacitar.</p>}
          {usuarios.map((u) => <div key={u.id}><button type="button" onClick={() => setUsuario({ usuario: u })} className="min-w-0 flex-1 text-left"><b>{u.nombre}</b><small>{[u.cargo, u.correo].filter(Boolean).join(" · ")}</small></button><i className={cn("rounded-full border px-2 py-0.5 text-xs font-medium not-italic", u.activo ? "border-green-200 bg-green-100 text-green-700" : "border-gray-200 bg-gray-100 text-gray-600")}>{u.activo ? "Activo" : "Sin acceso"}</i></div>)}
        </section>
      )}
      {parte === "bitacora" && (
        <>
          <Bitacora notas={notas} pista="Anota una decisión, un acuerdo o lo que pasó hoy" alAnotar={(x) => hacer(anotarProyecto(p.id, x), "Anotado.")} />
          <button type="button" onClick={() => void borrar()} className="ges-suelto text-destructive"><Trash2 size={17} /> Borrar el proyecto</button>
        </>
      )}

      {editar && <FormularioProyecto proyecto={p} empresas={empresas} alCerrar={() => setEditar(false)} />}
      {ticket && <FormularioTicket nuevo={{ gestion_id: p.id, empresa_id: p.empresa_id }} proyectos={[p]} empresas={empresas} alCerrar={() => setTicket(false)} />}
      {tarea && <FormularioTarea gestion={p.id} {...tarea} etapas={tareas.filter((x) => x.clase === "etapa")} alCerrar={() => setTarea(null)} />}
      {usuario && <FormularioUsuario gestion={p.id} usuario={usuario.usuario} alCerrar={() => setUsuario(null)} />}
    </div>
  );
}

/* ── Cronograma ───────────────────────────────────────────────────────── */

function Cronograma({ tareas, color, alAbrir }: { tareas: Tarea[]; color: { fondo: string; tinta: string }; alAbrir: (t: Tarea) => void }) {
  const marco = React.useRef<HTMLDivElement>(null);
  const etapas = tareas.filter((t) => t.clase === "etapa").sort((a, b) => (a.inicia ?? "9").localeCompare(b.inicia ?? "9"));
  const deEtapa = (id: number | null) => tareas.filter((t) => t.clase !== "etapa" && t.etapa_id === id).sort((a, b) => (a.inicia ?? a.termina ?? "9").localeCompare(b.inicia ?? b.termina ?? "9"));
  const filas = [...etapas.flatMap((e) => [e, ...deEtapa(e.id)]), ...deEtapa(null)];
  const fechas = tareas.flatMap((t) => [t.inicia, t.termina]).filter((f): f is string => !!f).sort();
  const hoyMismo = hoy();
  const desde = sumarDias(fechas[0] ?? hoyMismo, -3);
  const total = diasHasta(fechas.at(-1) ?? hoyMismo) - diasHasta(desde) + 5;
  const DIA = total > 150 ? 9 : total > 70 ? 14 : 22;
  const x = (dia: string) => (diasHasta(dia) - diasHasta(desde)) * DIA;
  const semanas = Array.from({ length: total }, (_, i) => sumarDias(desde, i)).filter((d) => new Date(`${d}T12:00:00Z`).getUTCDay() === 1);
  const hoyDentro = hoyMismo >= desde && x(hoyMismo) <= total * DIA;

  React.useEffect(() => {
    if (hoyDentro) marco.current?.scrollTo({ left: Math.max(0, x(hoyMismo) - 160) });
    // Solo al abrir: después manda quien lo está mirando.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!filas.length) return <div className="ges-vacio"><h2>Todavía no hay tareas</h2><p>Agrega la primera etapa y después lo que hay que hacer en ella.</p></div>;
  return (
    <div className="ges-gantt" style={{ "--b": color.fondo, "--bt": color.tinta } as React.CSSProperties}>
      <div className="ges-gantt__nombres">
        <div />
        {filas.map((t) => (
          <button key={t.id} type="button" data-clase={t.clase} data-hecha={t.estado === "hecha" || undefined} onClick={() => alAbrir(t)}>
            <span>{t.titulo}</span>
            <small>{t.clase === "etapa" ? "" : t.termina ? verDia(t.termina, corto) : "Sin fecha"}</small>
          </button>
        ))}
      </div>
      <div ref={marco} className="ges-gantt__marco">
        <div style={{ width: total * DIA }}>
          <div className="ges-gantt__dias">{semanas.map((d) => <span key={d} style={{ left: x(d) }}>{verDia(d, corto)}</span>)}</div>
          {semanas.map((d) => <i key={d} className="ges-gantt__raya" style={{ left: x(d) }} aria-hidden="true" />)}
          {hoyDentro && <i className="ges-gantt__hoy" style={{ left: x(hoyMismo) + DIA / 2 }} title="Hoy" />}
          {filas.map((t) => {
            const fin = t.termina ?? t.inicia;
            const tarde = t.estado !== "hecha" && t.clase !== "etapa" && !!fin && fin < hoyMismo;
            return (
              <div key={t.id} className="ges-gantt__fila">
                {fin && (
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-hidden="true"
                    title={`${t.titulo}: ${verDia(t.inicia ?? fin, corto)}${t.inicia && t.inicia !== fin ? ` al ${verDia(fin, corto)}` : ""}`}
                    data-clase={t.clase}
                    data-hecha={t.estado === "hecha" || undefined}
                    data-tarde={tarde || undefined}
                    style={t.clase === "hito" ? { left: x(fin) + DIA / 2 - 9 } : { left: x(t.inicia ?? fin), width: Math.max(DIA, x(fin) - x(t.inicia ?? fin) + DIA) }}
                    onClick={() => alAbrir(t)}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ── Tablero ──────────────────────────────────────────────────────────── */

const FONDO: Record<EstadoTarea, string> = { por_hacer: "bg-gray-100 text-gray-600 border-gray-200", en_curso: "bg-blue-100 text-blue-700 border-blue-200", revision: "bg-amber-100 text-amber-700 border-amber-200", hecha: "bg-green-100 text-green-700 border-green-200" };

function Tablero({ tareas, alAbrir }: { tareas: Tarea[]; alAbrir: (t: Tarea) => void }) {
  const [sobre, setSobre] = React.useState("");
  const pasar = (t: Tarea, a: EstadoTarea) => t.estado !== a && void hacer(marcarTarea(t.id, a), `«${t.titulo}»: ${ESTADOS_TAREA[a].toLowerCase()}.`);
  return (
    <div className="pnl-tablero ges-tablero">
      {(Object.keys(ESTADOS_TAREA) as EstadoTarea[]).map((e) => {
        const suyas = tareas.filter((t) => t.estado === e).sort((a, b) => (a.termina ?? "9").localeCompare(b.termina ?? "9"));
        return (
          <section
            key={e}
            onDragOver={(ev) => { ev.preventDefault(); if (sobre !== e) setSobre(e); }}
            onDragLeave={(ev) => !ev.currentTarget.contains(ev.relatedTarget as Node) && setSobre("")}
            onDrop={(ev) => { ev.preventDefault(); setSobre(""); const t = tareas.find((x) => x.id === Number(ev.dataTransfer.getData("text/plain"))); if (t) pasar(t, e); }}
            className={cn("rounded-xl", sobre === e && "ring-2 ring-primary ring-offset-4")}
          >
            <div className={cn("mb-3 flex items-center justify-between rounded-lg border px-3 py-2 text-sm font-semibold", FONDO[e])}><h2>{ESTADOS_TAREA[e]}</h2><span>{suyas.length}</span></div>
            <div className="space-y-2">
              {suyas.length === 0 && <p className="rounded-xl border-2 border-dashed border-border p-4 text-center text-sm text-muted-foreground">Nada aquí</p>}
              {suyas.map((t) => (
                <article key={t.id} draggable onDragStart={(ev) => ev.dataTransfer.setData("text/plain", String(t.id))} className="cursor-grab rounded-xl border border-border bg-white p-4">
                  <button type="button" onClick={() => alAbrir(t)} className="block w-full text-left">
                    <span className="block font-semibold leading-tight">{t.clase === "hito" && <Diamond size={14} className="mr-1.5 inline" aria-label="Hito" />}{t.titulo}</span>
                    <span className={cn("mt-1.5 block text-sm", t.estado !== "hecha" && t.termina && t.termina < hoy() ? "font-semibold text-red-700" : "text-muted-foreground")}>{[t.termina ? verDia(t.termina, corto) : "Sin fecha", t.responsable].filter(Boolean).join(" · ")}</span>
                  </button>
                  <div className="mt-3 flex items-center gap-2">
                    <select aria-label={`Estado de ${t.titulo}`} value={t.estado} onChange={(ev) => pasar(t, ev.target.value as EstadoTarea)} className="min-w-0 flex-1 rounded-lg border border-border px-2 py-1.5 text-sm">{Object.entries(ESTADOS_TAREA).map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select>
                    {t.prioridad === "Alta" && <span className={cn("rounded-full border px-2 py-0.5 text-xs font-medium", COLOR_PRIORIDAD.Alta)}>Alta</span>}
                  </div>
                </article>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function FormularioTarea({ gestion, tarea: t, etapa, clase, etapas, alCerrar }: { gestion: number; tarea?: Tarea; etapa?: number; clase?: Tarea["clase"]; etapas: Tarea[]; alCerrar: () => void }) {
  const [inicio] = React.useState(() => ({ titulo: t?.titulo ?? "", detalle: t?.detalle ?? "", clase: t?.clase ?? clase ?? "tarea", estado: t?.estado ?? "por_hacer", prioridad: t?.prioridad ?? "Media", responsable: t?.responsable ?? "", inicia: t?.inicia ?? "", termina: t?.termina ?? "", etapa_id: String(t?.etapa_id ?? etapa ?? "") }));
  const [f, setF] = React.useState(inicio);
  const [error, setError] = React.useState("");
  const [guardando, setGuardando] = React.useState(false);
  const pon = (c: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [c]: e.target.value });
  const QUE = { etapa: "etapa", tarea: "tarea", hito: "hito" }[f.clase];
  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    const r = await guardarTarea(gestion, t?.id ?? null, { ...f, etapa_id: Number(f.etapa_id) || null }).catch(() => ({ error: "No hay conexión. Intenta de nuevo." }));
    setGuardando(false);
    if (r.error) return setError(r.error);
    avisar("Guardado.");
    alCerrar();
  };
  const borrar = async () => {
    if (await confirmar({ titulo: `¿Borrar «${t!.titulo}»?`, texto: t!.clase === "etapa" ? "Sus tareas quedan, sin etapa." : undefined, aceptar: "Borrar", peligro: true, hacer: async () => (await borrarTarea(t!.id)).error })) {
      avisar("Borrado.");
      alCerrar();
    }
  };
  return (
    <Ventana titulo={t ? `Editar ${QUE}` : f.clase === "tarea" || f.clase === "etapa" ? `Nueva ${QUE}` : "Nuevo hito"} cambios={JSON.stringify(f) !== JSON.stringify(inicio)} ancho="max-w-lg" alCerrar={alCerrar}>
      <form onSubmit={(e) => void guardar(e)}>
        <div className="pnl-hoja-cuerpo grid grid-cols-2 gap-4 p-6">
          <Campo rotulo={f.clase === "etapa" ? "Nombre de la etapa" : f.clase === "hito" ? "Qué se cumple ese día" : "Qué hay que hacer"} className="col-span-2"><input value={f.titulo} onChange={pon("titulo")} className={CAMPO} /></Campo>
          {f.clase !== "hito" && <Campo rotulo="Empieza"><input type="date" value={f.inicia} onChange={pon("inicia")} className={CAMPO} /></Campo>}
          <Campo rotulo={f.clase === "hito" ? "Fecha" : "Termina"} className={f.clase === "hito" ? "col-span-2" : undefined}><input type="date" value={f.termina} onChange={pon("termina")} className={CAMPO} /></Campo>
          {f.clase !== "etapa" && (
            <>
              <Campo rotulo="Estado"><select value={f.estado} onChange={pon("estado")} className={CAMPO}>{Object.entries(ESTADOS_TAREA).map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></Campo>
              <Campo rotulo="Prioridad"><select value={f.prioridad} onChange={pon("prioridad")} className={CAMPO}>{PRIORIDADES.map((x) => <option key={x}>{x}</option>)}</select></Campo>
              <Campo rotulo="Etapa"><select value={f.etapa_id} onChange={pon("etapa_id")} className={CAMPO}><option value="">Sin etapa</option>{etapas.map((x) => <option key={x.id} value={x.id}>{x.titulo}</option>)}</select></Campo>
              <Campo rotulo="Responsable"><input value={f.responsable} onChange={pon("responsable")} className={CAMPO} /></Campo>
            </>
          )}
          <Campo rotulo="Detalle" className="col-span-2"><textarea rows={3} value={f.detalle} onChange={pon("detalle")} className={CAMPO} /></Campo>
        </div>
        <PieFormulario guardando={guardando} texto="Guardar" error={error} extra={t && <button type="button" onClick={() => void borrar()} className="flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-destructive"><Trash2 size={16} /> Borrar</button>} />
      </form>
    </Ventana>
  );
}

function FormularioUsuario({ gestion, usuario: u, alCerrar }: { gestion: number; usuario?: Usuario; alCerrar: () => void }) {
  const [inicio] = React.useState(() => ({ nombre: u?.nombre ?? "", correo: u?.correo ?? "", cargo: u?.cargo ?? "", activo: u ? !!u.activo : true }));
  const [f, setF] = React.useState(inicio);
  const [error, setError] = React.useState("");
  const [guardando, setGuardando] = React.useState(false);
  const terminar = async (trabajo: Promise<{ error?: string }>) => {
    setGuardando(true);
    const r = await trabajo.catch(() => ({ error: "No hay conexión. Intenta de nuevo." }));
    setGuardando(false);
    if (r.error) return setError(r.error);
    avisar("Guardado.");
    alCerrar();
  };
  return (
    <Ventana titulo={u ? "Editar usuario" : "Agregar usuario"} cambios={JSON.stringify(f) !== JSON.stringify(inicio)} ancho="max-w-md" alCerrar={alCerrar}>
      <form onSubmit={(e) => { e.preventDefault(); void terminar(guardarUsuario(gestion, { ...f, id: u?.id })); }}>
        <div className="pnl-hoja-cuerpo grid gap-4 p-6">
          <Campo rotulo="Nombre"><input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} className={CAMPO} /></Campo>
          <Campo rotulo="Correo"><input type="email" value={f.correo} onChange={(e) => setF({ ...f, correo: e.target.value })} className={CAMPO} /></Campo>
          <Campo rotulo="Cargo"><input value={f.cargo} onChange={(e) => setF({ ...f, cargo: e.target.value })} className={CAMPO} /></Campo>
          <label className="flex min-h-11 items-center gap-2.5 text-sm font-medium"><input type="checkbox" checked={f.activo} onChange={(e) => setF({ ...f, activo: e.target.checked })} className="h-4 w-4" /> Tiene acceso al software</label>
        </div>
        <PieFormulario guardando={guardando} texto="Guardar" error={error} extra={u && <button type="button" onClick={() => void terminar(borrarUsuario(u.id))} className="flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-destructive"><Trash2 size={16} /> Quitar</button>} />
      </form>
    </Ventana>
  );
}
