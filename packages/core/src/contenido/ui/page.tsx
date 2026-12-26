"use client";

import * as React from "react";
import { Bell, ChevronLeft, ChevronRight, Megaphone, Plus, Scissors, Send, Trash2, Users, Video } from "lucide-react";
import { avisar, confirmar, mensajeDe, preguntar } from "../../dialogos";
import { diasHasta, hoy, verDia } from "../../fechas";
import { Mes, diasDelMes, mesDe } from "../../mes";
import { pedir } from "../../pedir";
import { CAMPO, Campo, Cargando, Fallo, PieFormulario, Ventana } from "../../piezas";
import { cn } from "../../utils";
import { ESTADOS, ESTADO_ETIQUETA, MARCAS, MARCA_ETIQUETA, TIPOS, TIPO_ETIQUETA, ultimoDia, type Actividad, type ActividadNueva, type Estado, type Marca, type Tipo } from "../types";

/**
 * Calendario editorial.
 *
 * Es la portada de quien produce el contenido. Lo primero que responde es qué se quedó sin
 * hacer y qué toca hoy; el mes es el mapa.
 *
 * Las fechas son las del reloj de Colombia y se comparan como texto, sin husos de por medio.
 */

const ICONO: Record<Tipo, React.ReactNode> = {
  grabacion: <Video size={15} />,
  edicion: <Scissors size={15} />,
  publicacion: <Send size={15} />,
  reunion: <Users size={15} />,
  campana: <Megaphone size={15} />,
  recordatorio: <Bell size={15} />,
};
const COLOR: Record<Tipo, string> = {
  grabacion: "text-purple-700",
  edicion: "text-sky-700",
  publicacion: "text-emerald-700",
  reunion: "text-amber-700",
  campana: "text-rose-700",
  recordatorio: "text-slate-600",
};
const CHIP: Record<Estado, string> = {
  planificada: "border-gray-200 bg-gray-100 text-gray-600",
  en_proceso: "border-blue-200 bg-blue-100 text-blue-700",
  hecha: "border-green-200 bg-green-100 text-green-700",
  cancelada: "border-red-200 bg-red-100 text-red-700",
};
const DURACIONES = [15, 30, 45, 60, 90, 120, 180, 240, 480];

const horaDe = (a: Actividad) => (a.todo_el_dia ? "" : a.inicia_en.slice(11, 16));
const cerrada = (a: Actividad) => a.estado === "hecha" || a.estado === "cancelada";
const enPalabras = (min: number) => (min < 60 ? `${min} min` : `${(min / 60).toLocaleString("es-CO")} ${min === 60 ? "hora" : "horas"}`);

export default function CalendarioContenidoPage() {
  const [ancla, setAncla] = React.useState(hoy);
  const [elegido, setElegido] = React.useState(hoy);
  const [marca, setMarca] = React.useState<Marca | "">("");
  const [datos, setDatos] = React.useState<{ actividades: Actividad[]; atrasadas: Actividad[] } | null>(null);
  const [fallo, setFallo] = React.useState("");
  const [abrir, setAbrir] = React.useState<{ actividad?: Actividad } | null>(null);

  const mes = ancla.slice(0, 7);
  const cargar = React.useCallback(async () => {
    setFallo("");
    const dias = diasDelMes(`${mes}-01`);
    try {
      setDatos(await pedir(`/api/contenido?desde=${dias[0]}&hasta=${dias.at(-1)}`));
    } catch (e) {
      setFallo(mensajeDe(e));
    }
  }, [mes]);
  React.useEffect(() => void cargar(), [cargar]);

  const suya = (a: Actividad) => !marca || a.marca === marca || a.marca === "ambas";
  const actividades = (datos?.actividades ?? []).filter(suya);
  const atrasadas = (datos?.atrasadas ?? []).filter(suya);
  const delDia = (dia: string) => actividades.filter((a) => a.inicia_en.slice(0, 10) <= dia && dia <= ultimoDia(a));
  const hoyMismo = hoy();

  const cambiar = async (a: Actividad, cambio: Partial<ActividadNueva>, dicho: string) => {
    try {
      await pedir(`/api/contenido/${a.id}`, { metodo: "PATCH", datos: cambio });
      avisar(dicho);
      await cargar();
    } catch (e) {
      avisar(mensajeDe(e), "mal");
    }
  };
  const mover = async (a: Actividad) => {
    const dia = await preguntar({ titulo: "¿Para qué día queda?", texto: a.titulo, aceptar: "Mover", campo: { etiqueta: "Nueva fecha", tipo: "date", valor: hoyMismo } });
    if (dia) await cambiar(a, { inicia_en: `${dia}T${a.inicia_en.slice(11, 16)}` }, `Quedó para el ${verDia(dia, { day: "numeric", month: "long" })}.`);
  };

  /** Lo que se puede hacer con una actividad sin abrirla. */
  const pasos = (a: Actividad, atrasada = false) => (
    <div className="mt-2 flex flex-wrap gap-2">
      {cerrada(a) ? (
        <Paso alPulsar={() => void cambiar(a, { estado: "planificada" }, "Quedó abierta otra vez.")}>Reabrir</Paso>
      ) : (
        <>
          <Paso principal alPulsar={() => void cambiar(a, { estado: "hecha" }, a.tipo === "publicacion" ? "Marcada como publicada." : "Marcada como hecha.")}>{a.tipo === "publicacion" ? "Ya se publicó" : "Ya está hecha"}</Paso>
          {atrasada ? (
            <Paso alPulsar={() => void mover(a)}>Mover de día</Paso>
          ) : (
            a.estado === "planificada" && a.tipo !== "reunion" && a.tipo !== "recordatorio" && <Paso alPulsar={() => void cambiar(a, { estado: "en_proceso" }, "En proceso.")}>Empezar</Paso>
          )}
        </>
      )}
    </div>
  );

  const ficha = (a: Actividad, atrasada = false) => (
    <article key={a.id} className="rounded-xl border border-border p-3">
      <button type="button" onClick={() => setAbrir({ actividad: a })} className="block w-full text-left">
        <span className="flex items-center justify-between gap-2 text-sm">
          <span className={cn("flex items-center gap-1.5 font-semibold", COLOR[a.tipo])}>{ICONO[a.tipo]} {TIPO_ETIQUETA[a.tipo]}</span>
          <span className="text-muted-foreground">{atrasada ? verDia(ultimoDia(a), { day: "numeric", month: "short" }) : a.tipo === "campana" ? `Hasta el ${verDia(ultimoDia(a), { day: "numeric", month: "short" })}` : horaDe(a) || "Todo el día"}</span>
        </span>
        <span className={cn("mt-1 block font-semibold text-foreground", a.estado === "cancelada" && "line-through opacity-60")}>{a.titulo}</span>
        <span className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span className={cn("rounded-full border px-2 py-0.5 text-xs font-medium", CHIP[a.estado])}>{ESTADO_ETIQUETA[a.estado]}</span>
          {[MARCA_ETIQUETA[a.marca], a.responsable].filter(Boolean).join(" · ")}
        </span>
      </button>
      {pasos(a, atrasada)}
    </article>
  );

  return (
    <div className="space-y-5">
      <div className="pnl-cartel flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-secondary">Calendario de contenido</h1>
          <p className="mt-1 text-sm text-muted-foreground">Grabaciones, publicaciones, reuniones y campañas de las dos marcas.</p>
        </div>
        <button type="button" onClick={() => setAbrir({})} className="inline-flex h-11 shrink-0 items-center gap-2 rounded-lg bg-primary px-6 text-sm font-semibold text-white">
          <Plus size={18} /> Nueva actividad
        </button>
      </div>

      {fallo && <Fallo texto={fallo} reintentar={() => void cargar()} />}

      {atrasadas.length > 0 && (
        <section className="rounded-xl border border-border bg-card p-4">
          <h2 className="font-semibold text-foreground">{atrasadas.length === 1 ? "Una actividad se pasó de fecha" : `${atrasadas.length} actividades se pasaron de fecha`}</h2>
          <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">{atrasadas.map((a) => ficha(a, true))}</div>
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Mes anterior" onClick={() => setAncla(mesDe(ancla, -1))} className="grid h-11 w-9 place-items-center rounded-lg text-muted-foreground hover:bg-secondary/10"><ChevronLeft size={20} /></button>
          <button type="button" aria-label="Mes siguiente" onClick={() => setAncla(mesDe(ancla, 1))} className="grid h-11 w-9 place-items-center rounded-lg text-muted-foreground hover:bg-secondary/10"><ChevronRight size={20} /></button>
          <span className="mx-1 text-base font-semibold text-foreground first-letter:uppercase">{verDia(ancla, { month: "long", year: "numeric" })}</span>
          <button
            type="button"
            onClick={() => {
              setAncla(hoyMismo);
              setElegido(hoyMismo);
            }}
            className="min-h-10 rounded-lg border border-border px-4 text-sm font-medium text-foreground transition-colors hover:bg-secondary/5"
          >
            Hoy
          </button>
        </div>
        <div className="pnl-segmentos flex overflow-hidden rounded-lg border border-border">
          {(["", "systems", "energy"] as const).map((m) => (
            <button key={m} type="button" aria-pressed={marca === m} onClick={() => setMarca(m)} className={cn("px-4 py-2 text-sm font-medium transition-colors", marca === m ? "bg-secondary text-white" : "text-muted-foreground hover:bg-secondary/5")}>
              {m ? MARCA_ETIQUETA[m] : "Todas"}
            </button>
          ))}
        </div>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[1fr_22rem]">
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <Mes
            ancla={ancla}
            elegido={elegido}
            alElegir={setElegido}
            nombre={["actividad", "actividades"]}
            hay={(dia) => delDia(dia).map((a) => ({ id: a.id, texto: `${horaDe(a)} ${a.titulo}`, clase: cn(COLOR[a.tipo], cerrada(a) && "opacity-60", a.estado === "cancelada" && "line-through") }))}
          />
        </div>

        <section className="rounded-xl border border-border bg-card p-4">
          <h2 className="font-semibold text-foreground first-letter:uppercase">{verDia(elegido, { weekday: "long", day: "numeric", month: "long" })}</h2>
          {!datos ? (
            !fallo && <Cargando />
          ) : (
            <div className="mt-3 space-y-3">
              {delDia(elegido).map((a) => ficha(a, !cerrada(a) && ultimoDia(a) < hoyMismo))}
              {delDia(elegido).length === 0 && <p className="py-4 text-sm text-muted-foreground">{diasHasta(elegido) === 0 ? "No hay nada para hoy." : "No hay nada este día."}</p>}
              <button type="button" onClick={() => setAbrir({})} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border text-sm font-medium text-muted-foreground transition-colors hover:border-primary hover:text-primary">
                <Plus size={16} /> Agregar a este día
              </button>
            </div>
          )}
        </section>
      </div>

      {abrir && (
        <Formulario
          actividad={abrir.actividad}
          dia={elegido}
          personas={[...new Set((datos?.actividades ?? []).map((a) => a.responsable).filter((r): r is string => !!r))]}
          alCerrar={() => setAbrir(null)}
          alGuardar={() => void cargar()}
        />
      )}
    </div>
  );
}

function Paso({ principal, alPulsar, children }: { principal?: boolean; alPulsar: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={alPulsar} className={cn("min-h-10 rounded-lg px-3.5 text-sm font-semibold transition-colors", principal ? "bg-primary text-white" : "border border-border text-foreground hover:bg-secondary/5")}>
      {children}
    </button>
  );
}

function Formulario({ actividad: a, dia, personas, alCerrar, alGuardar }: { actividad?: Actividad; dia: string; personas: string[]; alCerrar: () => void; alGuardar: () => void }) {
  const [inicio] = React.useState(() => ({
    titulo: a?.titulo ?? "",
    tipo: a?.tipo ?? ("publicacion" as Tipo),
    marca: a?.marca ?? ("ambas" as Marca),
    dia: a?.inicia_en.slice(0, 10) ?? dia,
    hora: a?.inicia_en.slice(11, 16) ?? "09:00",
    todo_el_dia: a?.todo_el_dia ?? false,
    duracion_min: a?.duracion_min ?? 60,
    dias: a?.tipo === "campana" ? Math.max(1, Math.ceil(a.duracion_min / 1440)) : 7,
    estado: a?.estado ?? ("planificada" as Estado),
    responsable: a?.responsable ?? "",
    notas: a?.notas ?? "",
  }));
  const [f, setF] = React.useState(inicio);
  const [error, setError] = React.useState("");
  const [guardando, setGuardando] = React.useState(false);
  const lista = React.useId();
  const campana = f.tipo === "campana";
  const pon = (campo: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [campo]: e.target.value });

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.titulo.trim()) return setError("Escribe el título.");
    setGuardando(true);
    setError("");
    try {
      await pedir(a ? `/api/contenido/${a.id}` : "/api/contenido", {
        metodo: a ? "PATCH" : "POST",
        datos: {
          titulo: f.titulo,
          tipo: f.tipo,
          marca: f.marca,
          inicia_en: `${f.dia}T${f.hora || "09:00"}`,
          todo_el_dia: campana || f.todo_el_dia,
          duracion_min: campana ? Math.max(1, Number(f.dias) || 1) * 1440 : Number(f.duracion_min),
          estado: f.estado,
          responsable: f.responsable,
          notas: f.notas,
        },
      });
      avisar(a ? "Actividad guardada." : "Actividad anotada.");
      alGuardar();
      alCerrar();
    } catch (e) {
      setError(mensajeDe(e));
      setGuardando(false);
    }
  };

  const borrar = async () => {
    const hecho = await confirmar({ titulo: `¿Borrar «${a!.titulo}»?`, texto: "Si solo no se va a hacer, puedes dejarla como cancelada.", aceptar: "Borrar", peligro: true, hacer: async () => void (await pedir(`/api/contenido/${a!.id}`, { metodo: "DELETE" })) });
    if (!hecho) return;
    avisar("Actividad borrada.");
    alGuardar();
    alCerrar();
  };

  return (
    <Ventana titulo={a ? "Editar actividad" : "Nueva actividad"} cambios={JSON.stringify(f) !== JSON.stringify(inicio)} ancho="max-w-lg" alCerrar={alCerrar}>
      <form onSubmit={(e) => void guardar(e)}>
        <div className="pnl-hoja-cuerpo grid grid-cols-2 gap-4 p-6">
          <Campo rotulo="Título" className="col-span-2"><input value={f.titulo} onChange={pon("titulo")} placeholder="Ej.: Grabar cómo se entrega una herramienta" className={CAMPO} /></Campo>
          <Campo rotulo="Tipo"><select value={f.tipo} onChange={pon("tipo")} className={CAMPO}>{TIPOS.map((t) => <option key={t} value={t}>{TIPO_ETIQUETA[t]}</option>)}</select></Campo>
          <Campo rotulo="Marca"><select value={f.marca} onChange={pon("marca")} className={CAMPO}>{MARCAS.map((m) => <option key={m} value={m}>{MARCA_ETIQUETA[m]}</option>)}</select></Campo>
          <Campo rotulo={campana ? "Empieza" : "Fecha"}><input type="date" required value={f.dia} onChange={pon("dia")} className={CAMPO} /></Campo>
          {campana ? (
            <Campo rotulo="Cuántos días dura"><input type="number" min={1} max={92} value={f.dias} onChange={pon("dias")} className={CAMPO} /></Campo>
          ) : (
            <Campo rotulo="Hora"><input type="time" value={f.todo_el_dia ? "" : f.hora} disabled={f.todo_el_dia} onChange={pon("hora")} className={CAMPO} /></Campo>
          )}
          {!campana && (
            <>
              <label className="flex min-h-11 items-center gap-2.5 self-end text-sm font-medium">
                <input type="checkbox" checked={f.todo_el_dia} onChange={(e) => setF({ ...f, todo_el_dia: e.target.checked })} className="h-4 w-4 accent-primary" /> Todo el día
              </label>
              <Campo rotulo="Cuánto dura">
                <select value={f.duracion_min} disabled={f.todo_el_dia} onChange={pon("duracion_min")} className={CAMPO}>
                  {[...new Set([...DURACIONES, Number(f.duracion_min)])].sort((x, y) => x - y).map((m) => <option key={m} value={m}>{enPalabras(m)}</option>)}
                </select>
              </Campo>
            </>
          )}
          <Campo rotulo="Estado"><select value={f.estado} onChange={pon("estado")} className={CAMPO}>{ESTADOS.map((s) => <option key={s} value={s}>{ESTADO_ETIQUETA[s]}</option>)}</select></Campo>
          <Campo rotulo="Responsable"><input list={lista} value={f.responsable} onChange={pon("responsable")} className={CAMPO} /></Campo>
          <datalist id={lista}>{personas.map((p) => <option key={p} value={p} />)}</datalist>
          <Campo rotulo="Notas" className="col-span-2"><textarea rows={4} value={f.notas} onChange={pon("notas")} placeholder="Guion, enlaces, lo que hay que llevar…" className={CAMPO} /></Campo>
        </div>
        <PieFormulario
          guardando={guardando}
          texto="Guardar"
          error={error}
          extra={
            a && (
              <button type="button" onClick={() => void borrar()} className="flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-destructive hover:bg-destructive/10">
                <Trash2 size={16} /> Borrar
              </button>
            )
          }
        />
      </form>
    </Ventana>
  );
}
