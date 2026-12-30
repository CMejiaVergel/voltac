"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Bot, BotOff, CalendarClock, Check, ChevronLeft, ChevronRight, Pencil, Plus, RotateCcw, Trash2, Video } from "lucide-react";
import { avisar, confirmar, mensajeDe, preguntar } from "@voltac/core/dialogos";
import { diasHasta, hoy, sumarDias, verDia } from "@voltac/core/fechas";
import { DIAS, Mes, mesDe } from "@voltac/core/mes";
import { Fallo, Ventana } from "@voltac/core/piezas";
import { EventoModal } from "@voltac/core/accounting/ui/calendario/components/EventoModal";
import { colorDe } from "@voltac/core/panel/secciones";
import { ORIGENES, type Cita, type Origen } from "@voltac/core/calendario/comun";
import { diasDelMes, lunesDe } from "@voltac/core/calendario/dias";
import { cn } from "@voltac/core/utils";
import { borrarCita, leerCitas, marcarCita, moverCita, responderReunion } from "./acciones";
import { Nuevo } from "./Nuevo";
import "./calendario.css";

type Vista = "semana" | "mes";
const colorCita = (o: Origen) => (o === "recordatorios" ? { fondo: "#ffcf0d", tinta: "#17181f" } : colorDe(ORIGENES[o].ruta));
const minutosDe = (hora: string) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5));
export const horaCorta = (hora: string) => {
  const h = Number(hora.slice(0, 2));
  return `${h % 12 || 12}:${hora.slice(3, 5)} ${h < 12 ? "a. m." : "p. m."}`;
};

export function Calendario({ ancla: dePartida, citas: primeras, origenes, ver, abrir }: { ancla: string; citas: Cita[]; origenes: Origen[]; ver: Origen | null; abrir: string | null }) {
  const router = useRouter();
  const [vista, setVista] = React.useState<Vista>("mes");
  const [ancla, setAncla] = React.useState(dePartida);
  const [elegido, setElegido] = React.useState(dePartida);
  const [ocultos, setOcultos] = React.useState<Origen[]>(() => (ver ? origenes.filter((o) => o !== ver) : []));
  const [meses, setMeses] = React.useState<Record<string, Cita[]>>({ [dePartida.slice(0, 7)]: primeras });
  const [fallo, setFallo] = React.useState("");
  const [abierta, setAbierta] = React.useState<string | null>(abrir);
  const [nuevo, setNuevo] = React.useState<{ dia: string; hora?: string; cita?: Cita } | null>(null);
  const [contable, setContable] = React.useState<{ dia: string; cita?: Cita } | null>(null);
  const lista = React.useRef<HTMLElement>(null);
  const hoyMismo = hoy();

  // En una pantalla ancha cabe la semana con sus horas, que es como se trabaja.
  React.useEffect(() => {
    if (!ver && window.matchMedia("(min-width: 1100px)").matches) setVista("semana");
  }, [ver]);

  const mes = ancla.slice(0, 7);
  const cargar = React.useCallback(async (cual: string) => {
    const dias = diasDelMes(`${cual}-01`);
    const r = await leerCitas(dias[0], dias.at(-1)!).catch((e) => ({ error: mensajeDe(e), citas: undefined }));
    if (r.citas) setMeses((m) => ({ ...m, [cual]: r.citas! }));
    setFallo(r.error ?? "");
  }, []);
  React.useEffect(() => {
    if (!meses[mes]) void cargar(mes);
  }, [mes, meses, cargar]);

  const todas = meses[mes] ?? [];
  const citas = todas.filter((c) => !ocultos.includes(c.origen));
  const delDia = (dia: string) => citas.filter((c) => c.dia <= dia && dia <= c.hasta);
  const cita = todas.find((c) => c.clave === abierta) ?? null;

  /** Lo que cambió pudo pasar a otro mes: los demás se vuelven a pedir cuando se miren. */
  const refrescar = async () => {
    setMeses((m) => ({ [mes]: m[mes] ?? [] }));
    await cargar(mes);
    router.refresh();
  };
  const hacer = async (trabajo: Promise<{ error?: string }>, dicho: string, cerrar = true) => {
    const { error } = await trabajo.catch((e) => ({ error: mensajeDe(e) }));
    if (error) return avisar(error, "mal");
    avisar(dicho);
    if (cerrar) setAbierta(null);
    await refrescar();
  };
  const mover = async (c: Cita) => {
    const dia = await preguntar({ titulo: "¿Para qué día queda?", texto: c.titulo, aceptar: "Cambiar fecha", campo: { etiqueta: "Nueva fecha", tipo: "date", valor: c.dia < hoyMismo ? hoyMismo : c.dia } });
    if (dia && dia !== c.dia) await hacer(moverCita(c.clave, dia, null), `Quedó para el ${verDia(dia, { day: "numeric", month: "long" })}.`);
  };
  const borrar = async (c: Cita) => {
    const repite = c.evento?.recurrence && c.evento.recurrence !== "none";
    if (await confirmar({ titulo: `¿Borrar «${c.titulo}»?`, texto: repite ? "Se borran también todas sus repeticiones." : "No se puede recuperar.", aceptar: "Borrar", peligro: true })) await hacer(borrarCita(c.clave), "Borrado.");
  };
  const soltar = (clave: string, dia: string, hora: string | null) => {
    const c = todas.find((x) => x.clave === clave);
    if (!c?.puede.mover || (c.dia === dia && (!hora || hora === c.hora))) return;
    // Se ve en su lugar de inmediato; si el servidor dice que no, vuelve.
    setMeses((m) => ({ ...m, [mes]: (m[mes] ?? []).map((x) => (x.clave === clave ? { ...x, dia, hasta: sumarDias(dia, diasHasta(x.hasta) - diasHasta(x.dia)), hora: x.hora && hora ? hora : x.hora } : x)) }));
    void hacer(moverCita(clave, dia, c.hora ? hora : null), `Quedó para el ${verDia(dia, { weekday: "long", day: "numeric", month: "long" })}${c.hora && hora ? ` a las ${horaCorta(hora)}` : ""}.`, false);
  };

  const dias = Array.from({ length: 7 }, (_, i) => sumarDias(lunesDe(ancla), i));
  const saltar = (n: number) => {
    const otro = vista === "semana" ? sumarDias(ancla, 7 * n) : mesDe(ancla, n);
    setAncla(otro);
    setElegido(vista === "semana" ? sumarDias(elegido, 7 * n) : otro.slice(0, 7) === hoyMismo.slice(0, 7) ? hoyMismo : otro);
  };
  const elegir = (dia: string) => {
    setElegido(dia);
    if (dia.slice(0, 7) !== mes) setAncla(dia);
    if (window.matchMedia("(max-width: 767px)").matches) lista.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  };
  const rotulo = vista === "mes" ? verDia(ancla, { month: "long", year: "numeric" }) : `${verDia(dias[0], dias[0].slice(5, 7) === dias[6].slice(5, 7) ? { day: "numeric" } : { day: "numeric", month: "long" })} al ${verDia(dias[6], { day: "numeric", month: "long", year: "numeric" })}`;

  const ficha = (c: Cita) => {
    const { fondo, tinta } = colorCita(c.origen);
    const tarde = !c.cerrada && c.hasta < hoyMismo && (c.puede.hecha || c.origen === "contabilidad");
    return (
      <li key={c.clave} className="cal-ficha" data-cerrada={c.cerrada || undefined}>
        <button type="button" onClick={() => setAbierta(c.clave)}>
          <span className="cal-ficha__hora" style={{ background: fondo, color: tinta }}>{c.hora ? horaCorta(c.hora) : "Todo el día"}</span>
          <span className="min-w-0 flex-1">
            <b>{c.titulo}</b>
            <small>{[c.que, c.detalle].filter(Boolean).join(" · ")}</small>
            {tarde && <em>Se pasó de fecha</em>}
          </span>
        </button>
        {c.puede.hecha && (
          <button type="button" className="cal-ficha__hecha" aria-label={c.cerrada ? `Reabrir ${c.titulo}` : `Marcar como hecho ${c.titulo}`} title={c.cerrada ? "Reabrir" : "Marcar como hecho"} onClick={() => void hacer(marcarCita(c.clave, !c.cerrada), c.cerrada ? "Quedó pendiente otra vez." : "Hecho.")}>
            {c.cerrada ? <RotateCcw size={18} /> : <Check size={20} />}
          </button>
        )}
      </li>
    );
  };

  return (
    <div className="space-y-5">
      <div className="pnl-cartel flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-secondary">Calendario</h1>
          <p className="text-secondary/60">Reuniones, seguimientos, entregas, vencimientos y publicaciones, todo junto.</p>
        </div>
        <button type="button" onClick={() => setNuevo({ dia: elegido })} className="inline-flex h-11 shrink-0 items-center gap-2 rounded-lg bg-primary px-6 text-sm font-semibold text-white">
          <Plus size={18} /> Nuevo
        </button>
      </div>

      {fallo && <Fallo texto={fallo} reintentar={() => void cargar(mes)} />}

      <div className="cal-barra">
        <div className="flex items-center gap-1">
          <button type="button" aria-label={vista === "semana" ? "Semana anterior" : "Mes anterior"} onClick={() => saltar(-1)} className="grid h-11 w-9 place-items-center rounded-lg hover:bg-secondary/10"><ChevronLeft size={20} /></button>
          <button type="button" aria-label={vista === "semana" ? "Semana siguiente" : "Mes siguiente"} onClick={() => saltar(1)} className="grid h-11 w-9 place-items-center rounded-lg hover:bg-secondary/10"><ChevronRight size={20} /></button>
          <h2 className="mx-1 text-lg font-semibold first-letter:uppercase">{rotulo}</h2>
        </div>
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => { setAncla(hoyMismo); setElegido(hoyMismo); }} className="min-h-10 rounded-lg border border-border bg-white px-4 text-sm font-medium">Hoy</button>
          <div className="pnl-segmentos cal-vistas flex overflow-hidden rounded-lg border border-border">
            {(["semana", "mes"] as const).map((v) => (
              <button key={v} type="button" aria-pressed={vista === v} onClick={() => { setVista(v); setAncla(elegido); }} className={cn("px-4 py-2 text-sm font-medium", vista === v ? "bg-secondary text-white" : "text-muted-foreground")}>{v === "semana" ? "Semana" : "Mes"}</button>
            ))}
          </div>
        </div>
      </div>

      <div className="cal-origenes" role="group" aria-label="Qué se muestra">
        {origenes.map((o) => {
          const { fondo, tinta } = colorCita(o);
          const puesto = !ocultos.includes(o);
          return (
            <button key={o} type="button" aria-pressed={puesto} style={puesto ? { background: fondo, color: tinta } : undefined} onClick={() => setOcultos(puesto ? [...ocultos, o] : ocultos.filter((x) => x !== o))}>
              {puesto && <Check size={15} aria-hidden="true" />}
              {ORIGENES[o].nombre}
            </button>
          );
        })}
      </div>

      <div className={cn("cal-cuerpo", vista === "semana" && "cal-cuerpo--semana")}>
        {vista === "mes" ? (
          <div className="overflow-hidden rounded-xl border border-border bg-card">
            <Mes
              ancla={ancla}
              elegido={elegido}
              alElegir={elegir}
              nombre={["cosa anotada", "cosas anotadas"]}
              hay={(dia) => delDia(dia).map((c) => ({ id: c.clave, texto: `${c.hora ? `${c.hora} ` : ""}${c.titulo}`, clase: cn("cal-tira", `cal-de-${c.origen}`, c.cerrada && "cal-tira--cerrada") }))}
            />
          </div>
        ) : (
          <Semana dias={dias} elegido={elegido} delDia={delDia} alElegir={setElegido} alAbrir={(c) => setAbierta(c.clave)} alCrear={(dia, hora) => setNuevo({ dia, hora })} alSoltar={soltar} />
        )}

        <section ref={lista} className="cal-dia">
          <h2 className="first-letter:uppercase">{verDia(elegido, { weekday: "long", day: "numeric", month: "long" })}</h2>
          <ul>{delDia(elegido).map(ficha)}</ul>
          {delDia(elegido).length === 0 && <p>{elegido === hoyMismo ? "No hay nada para hoy." : "No hay nada este día."}</p>}
          <button type="button" className="cal-agregar" onClick={() => setNuevo({ dia: elegido })}><Plus size={16} /> Agregar a este día</button>
        </section>
      </div>

      {cita && (
        <Ventana titulo={cita.titulo} detalle={`${cita.que} · ${ORIGENES[cita.origen].nombre}`} ancho="max-w-lg" alCerrar={() => setAbierta(null)}>
          <div className="pnl-hoja-cuerpo space-y-4 p-6">
            <p className="text-lg font-semibold first-letter:uppercase">
              {verDia(cita.dia, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
              {cita.hasta !== cita.dia && ` al ${verDia(cita.hasta, { day: "numeric", month: "long" })}`}
              {cita.hora && <span className="block font-normal">{horaCorta(cita.hora)}</span>}
            </p>
            {cita.detalle && <p className="whitespace-pre-line text-muted-foreground [overflow-wrap:anywhere]">{cita.detalle}</p>}
            {cita.puede.responder && (
              <div className="cal-asiste">
                <p>{cita.asiste ? "El asistente de reuniones entra y hace el acta." : "¿Quieres que el asistente de reuniones entre y haga el acta?"}</p>
                <div>
                  <button type="button" aria-pressed={cita.asiste} onClick={() => void hacer(responderReunion(cita.clave, true), "El asistente va a entrar.", false)}><Bot size={18} /> Que entre</button>
                  <button type="button" aria-pressed={!cita.asiste} onClick={() => void hacer(responderReunion(cita.clave, false), "El asistente no va a entrar.", false)}><BotOff size={18} /> Que no entre</button>
                </div>
              </div>
            )}
            <div className="cal-acciones">
              {cita.enlace && <a href={cita.enlace} target="_blank" rel="noopener"><Video size={18} /> Entrar a la reunión</a>}
              {cita.puede.hecha && <button type="button" onClick={() => void hacer(marcarCita(cita.clave, !cita.cerrada), cita.cerrada ? "Quedó pendiente otra vez." : "Hecho.")}>{cita.cerrada ? <RotateCcw size={18} /> : <Check size={18} />} {cita.cerrada ? "Dejar pendiente" : "Ya está hecho"}</button>}
              {cita.puede.mover && <button type="button" onClick={() => void mover(cita)}><CalendarClock size={18} /> Cambiar fecha</button>}
              {cita.puede.editar && (
                <button
                  type="button"
                  onClick={() => {
                    setAbierta(null);
                    if (cita.evento) setContable({ dia: cita.dia, cita });
                    else setNuevo({ dia: cita.dia, cita });
                  }}
                >
                  <Pencil size={18} /> Editar
                </button>
              )}
              {cita.href && <Link href={cita.href}><ArrowUpRight size={18} /> Abrir en {ORIGENES[cita.origen].nombre}</Link>}
              {cita.puede.borrar && <button type="button" className="text-destructive" onClick={() => void borrar(cita)}><Trash2 size={18} /> Borrar</button>}
            </div>
          </div>
        </Ventana>
      )}

      {nuevo && (
        <Nuevo
          key={`${nuevo.dia}-${nuevo.hora}-${nuevo.cita?.clave}`}
          dia={nuevo.dia}
          hora={nuevo.hora}
          cita={nuevo.cita}
          reuniones={origenes.includes("reuniones")}
          contabilidad={origenes.includes("contabilidad")}
          alContable={() => { setContable({ dia: nuevo.dia }); setNuevo(null); }}
          alCerrar={() => setNuevo(null)}
          alGuardar={() => void refrescar()}
        />
      )}
      {contable && <EventoModal evento={contable.cita?.evento} dia={contable.dia} alCerrar={() => setContable(null)} alGuardar={() => void refrescar()} />}
    </div>
  );
}

/* ── La semana, con sus horas ─────────────────────────────────────────── */

const ALTO = 64;
/** Renglones enteros que caben en una pieza, de 16 px y con 3 px de aire arriba y abajo. */
const caben = (alto: number) => Math.max(1, Math.floor((alto - 6) / 16));

/** Lo que se cruza en hora se reparte el ancho del día. */
function repartir(citas: Cita[]) {
  const puestas: { c: Cita; de: number; a: number; carril: number; carriles: number }[] = [];
  let grupo: typeof puestas = [];
  let fin = -1;
  const cerrar = () => {
    const carriles = Math.max(0, ...grupo.map((g) => g.carril)) + 1;
    for (const g of grupo) g.carriles = carriles;
    grupo = [];
  };
  for (const c of citas) {
    const de = minutosDe(c.hora!);
    const a = Math.min(1440, de + Math.max(30, c.minutos));
    if (de >= fin) cerrar();
    const usados = new Set(grupo.filter((g) => g.a > de).map((g) => g.carril));
    let carril = 0;
    while (usados.has(carril)) carril++;
    const p = { c, de, a, carril, carriles: 1 };
    grupo.push(p);
    puestas.push(p);
    fin = Math.max(fin, a);
  }
  cerrar();
  return puestas;
}

function Semana({ dias, elegido, delDia, alElegir, alAbrir, alCrear, alSoltar }: { dias: string[]; elegido: string; delDia: (dia: string) => Cita[]; alElegir: (dia: string) => void; alAbrir: (c: Cita) => void; alCrear: (dia: string, hora: string) => void; alSoltar: (clave: string, dia: string, hora: string | null) => void }) {
  const marco = React.useRef<HTMLDivElement>(null);
  const [ahora, setAhora] = React.useState<number | null>(null);
  const [sobre, setSobre] = React.useState<string | null>(null);
  const hoyMismo = hoy();

  React.useEffect(() => {
    const mirar = () => setAhora(((Date.now() - 5 * 3_600_000) % 86_400_000) / 60_000);
    mirar();
    const t = setInterval(mirar, 60_000);
    marco.current?.scrollTo({ top: 7 * ALTO - 14 }); // Un poco antes: la hora va centrada en su línea y quedaba cortada.
    return () => clearInterval(t);
  }, []);

  const tira = (c: Cita, estilo?: React.CSSProperties, clase?: string, lineas = 9) => {
    const { fondo, tinta } = colorCita(c.origen);
    return (
      <button
        key={c.clave}
        type="button"
        draggable={!!c.puede.mover}
        onDragStart={(e) => { e.dataTransfer.setData("text/plain", c.clave); e.dataTransfer.effectAllowed = "move"; }}
        onClick={(e) => { e.stopPropagation(); alAbrir(c); }}
        title={c.hora ? `${horaCorta(c.hora)} · ${c.titulo}` : c.titulo}
        data-cerrada={c.cerrada || undefined}
        className={cn("cal-pieza", clase)}
        style={{ background: fondo, color: tinta, "--renglones": Math.max(1, lineas - 1), ...estilo } as React.CSSProperties}
      >
        <b>{c.titulo}</b>
        {c.hora && lineas > 1 && <span>{horaCorta(c.hora)}</span>}
      </button>
    );
  };
  const recibe = (dia: string, hora: (e: React.DragEvent) => string | null) => ({
    onDragOver: (e: React.DragEvent) => { e.preventDefault(); if (sobre !== dia) setSobre(dia); },
    onDragLeave: () => setSobre(null),
    onDrop: (e: React.DragEvent) => { e.preventDefault(); setSobre(null); alSoltar(e.dataTransfer.getData("text/plain"), dia, hora(e)); },
  });
  const horaEn = (e: React.MouseEvent) => {
    const { top } = e.currentTarget.getBoundingClientRect();
    const medias = Math.max(0, Math.min(47, Math.floor(((e.clientY - top) / ALTO) * 2)));
    return `${String(Math.floor(medias / 2)).padStart(2, "0")}:${medias % 2 ? "30" : "00"}`;
  };

  return (
    <div className="cal-semana">
      <div className="cal-semana__dias">
        <span />
        {dias.map((dia, i) => (
          <button key={dia} type="button" aria-pressed={dia === elegido} data-hoy={dia === hoyMismo || undefined} aria-label={verDia(dia, { weekday: "long", day: "numeric", month: "long" })} onClick={() => alElegir(dia)}>
            {DIAS[i]} <b>{Number(dia.slice(8))}</b>
            {delDia(dia).length > 0 && <i aria-hidden="true" />}
          </button>
        ))}
      </div>
      <div className="cal-semana__sueltas">
        <span>Todo el día</span>
        {dias.map((dia) => <div key={dia} data-sobre={sobre === dia || undefined} {...recibe(dia, () => null)}>{delDia(dia).filter((c) => !c.hora).map((c) => tira(c))}</div>)}
      </div>
      <div ref={marco} className="cal-semana__marco">
        <div className="cal-semana__horas" style={{ height: 24 * ALTO, "--hora": `${ALTO}px` } as React.CSSProperties}>
          <div className="cal-reloj" aria-hidden="true">
            {Array.from({ length: 23 }, (_, h) => <span key={h} style={{ top: (h + 1) * ALTO }}>{(h + 1) % 12 || 12} {h + 1 < 12 ? "a. m." : "p. m."}</span>)}
          </div>
          {dias.map((dia) => (
            <div key={dia} data-hoy={dia === hoyMismo || undefined} data-sobre={sobre === dia || undefined} onClick={(e) => alCrear(dia, horaEn(e))} {...recibe(dia, horaEn)}>
              {repartir(delDia(dia).filter((c) => c.hora)).map(({ c, de, a, carril, carriles }) =>
                tira(c, { top: (de / 60) * ALTO + 1, height: ((a - de) / 60) * ALTO - 2, left: `calc(${(carril / carriles) * 100}% + 2px)`, width: `calc(${100 / carriles}% - 5px)` }, "cal-pieza--hora", caben(((a - de) / 60) * ALTO - 2)),
              )}
              {dia === hoyMismo && ahora !== null && <i className="cal-ahora" style={{ top: (ahora / 60) * ALTO }} aria-hidden="true" />}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
