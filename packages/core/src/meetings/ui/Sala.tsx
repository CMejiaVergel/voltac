"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Copy, FileText, LogIn, LogOut, RefreshCw, SendHorizontal, Sparkles, Trash2 } from "lucide-react";
import { confirmar } from "../../dialogos";
import { cn } from "../../utils";
import {
  ACTIVOS,
  PLATAFORMA_ETIQUETA,
  reloj,
  type Compromiso,
  type Consumo,
  type EstadoAgente,
  type Mensaje,
  type Recomendacion,
  type Reunion,
  type Segmento,
  type TipoRecomendacion,
} from "../tipos";
import { Aviso, CAMPO, Estado, PRIMARIO, SECUNDARIO, pedir } from "./comun";
import { Pendientes } from "./Pendientes";

/**
 * Una reunión: sala en vivo mientras ocurre, acta cuando termina.
 *
 * Se consulta cada dos segundos pidiendo solo lo posterior a la última revisión
 * vista. Con un solo espectador eso es más simple y resistente que un socket, y
 * sobrevive sin hacer nada a un reinicio del servidor.
 */

const TIPO: Record<TipoRecomendacion, { t: string; c: string }> = {
  responder: { t: "Responde", c: "text-blue-700" },
  preguntar: { t: "Pregunta", c: "text-violet-700" },
  advertir: { t: "Cuidado", c: "text-red-700" },
  proponer: { t: "Propón", c: "text-emerald-700" },
};

interface Respuesta {
  reunion: Reunion;
  agente: EstadoAgente;
  segmentos: Segmento[];
  recomendaciones: Recomendacion[];
  mensajes: Mensaje[];
  compromisos: Compromiso[];
  consumo: Consumo;
}

export default function SalaPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const url = `/api/meetings/${id}`;

  const [reunion, setReunion] = React.useState<Reunion | null>(null);
  const [agente, setAgente] = React.useState<EstadoAgente | null>(null);
  const [segmentos, setSegmentos] = React.useState<Segmento[]>([]);
  const [recs, setRecs] = React.useState<Recomendacion[]>([]);
  const [mensajes, setMensajes] = React.useState<Mensaje[]>([]);
  const [compromisos, setCompromisos] = React.useState<Compromiso[]>([]);
  const [consumo, setConsumo] = React.useState<Consumo | null>(null);
  const [error, setError] = React.useState("");
  const [aviso, setAviso] = React.useState("");
  const cursor = React.useRef({ rev: 0, rec: 0, ocupado: false });

  const cargar = React.useCallback(async () => {
    const c = cursor.current;
    if (c.ocupado) return;
    c.ocupado = true;
    const r = await pedir<Respuesta>(`${url}?rev=${c.rev}&rec=${c.rec}`);
    c.ocupado = false;
    if (!r.success) return setError(r.error);
    setError("");
    setReunion(r.reunion);
    setAgente(r.agente);
    setMensajes(r.mensajes);
    setCompromisos(r.compromisos);
    setConsumo(r.consumo);
    if (r.segmentos.length) {
      c.rev = Math.max(c.rev, ...r.segmentos.map((s) => s.rev));
      setSegmentos((antes) => {
        const m = new Map(antes.map((s) => [s.id, s]));
        for (const s of r.segmentos) m.set(s.id, s);
        return [...m.values()].sort((a, b) => a.id - b.id);
      });
    }
    if (r.recomendaciones.length) {
      c.rec = Math.max(c.rec, ...r.recomendaciones.map((x) => x.id));
      setRecs((antes) => {
        const ya = new Set(antes.map((x) => x.id));
        return [...antes, ...r.recomendaciones.filter((x) => !ya.has(x.id))];
      });
    }
  }, [url]);

  const esperando = mensajes.some((m) => m.respuesta === null);
  const rapido = esperando || !reunion || !["lista", "error", "cancelada"].includes(reunion.estado);
  React.useEffect(() => {
    void cargar();
    const t = setInterval(cargar, rapido ? 2000 : 15_000);
    return () => clearInterval(t);
  }, [cargar, rapido]);

  if (!reunion) return error ? <Aviso>{error}</Aviso> : <p className="text-sm text-muted-foreground">Cargando…</p>;

  const activa = ACTIVOS.includes(reunion.estado);
  const orden = async (accion: string, texto?: string) => {
    const r = await pedir(url, "POST", { accion, texto });
    setAviso(r.success ? "" : r.error);
    await cargar();
    return r.success;
  };

  const copiarContexto = async () => {
    try {
      const r = await fetch(`${url}/documento?formato=md`);
      if (!r.ok) throw new Error();
      await navigator.clipboard.writeText(await r.text());
      setAviso("Contexto copiado. Pégalo en una sesión nueva de Claude.");
    } catch {
      setAviso("No se pudo copiar el contexto.");
    }
  };

  return (
    <div className="space-y-5">
      <div className="pnl-cartel pnl-cartel--detalle">
        <Link href="/admin/meetings" className="pnl-atras inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary mb-2">
          <ArrowLeft size={15} /> Meetings
        </Link>
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold break-words">{reunion.titulo}</h1>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-sm text-muted-foreground">
              <Estado estado={reunion.estado} />
              <span>{(reunion.iniciada_en ?? reunion.inicia_en).replace("T", " ")}</span>
              <a href={reunion.enlace} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                Abrir en {PLATAFORMA_ETIQUETA[reunion.plataforma]}
              </a>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            {activa && (
              <>
                <button className={SECUNDARIO} onClick={() => orden("analizar")} disabled={reunion.estado !== "en_curso"}>
                  <Sparkles size={16} /> Recomendar ahora
                </button>
                <button className={PRIMARIO} onClick={() => orden("salir")}><LogOut size={16} /> Sacar al asistente y hacer acta</button>
              </>
            )}
            {["programada", "error", "cancelada"].includes(reunion.estado) && (
              <button className={PRIMARIO} onClick={() => orden("entrar")}><LogIn size={16} /> Entrar ahora</button>
            )}
            {segmentos.length > 0 && (
              <button className={SECUNDARIO} onClick={copiarContexto}><Copy size={16} /> Copiar contexto</button>
            )}
            {!activa && segmentos.length > 0 && reunion.estado !== "procesando" && (
              <button className={SECUNDARIO} onClick={() => orden("acta")}><RefreshCw size={16} /> {reunion.acta ? "Rehacer acta" : "Hacer acta"}</button>
            )}
            {reunion.acta && (
              <a className={PRIMARIO} href={`${url}/documento`} target="_blank" rel="noreferrer"><FileText size={16} /> Acta en PDF</a>
            )}
            {!activa && (reunion.estado !== "procesando" || reunion.detalle_estado) && (
              <button
                aria-label="Borrar reunión"
                className={cn(SECUNDARIO, "px-3 text-destructive")}
                onClick={async () => {
                  if (!(await confirmar({ titulo: "¿Borrar la reunión?", texto: "Se borran la transcripción, el acta y los pendientes de esta reunión. No se puede deshacer.", aceptar: "Borrar", peligro: true }))) return;
                  const r = await pedir(url, "DELETE");
                  if (r.success) router.push("/admin/meetings");
                  else setAviso(r.error);
                }}
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>
        </div>
      </div>

      {error && <Aviso>{error}</Aviso>}
      {aviso && <p role="status" className="text-sm rounded-xl border border-border bg-muted px-4 py-3">{aviso}</p>}
      {reunion.detalle_estado && <Aviso>{reunion.detalle_estado}</Aviso>}
      {rapido && agente && !agente.conectado && (
        <Aviso>El asistente no está conectado. Al volver retoma la reunión donde iba.</Aviso>
      )}

      {reunion.acta ? (
        <div className="grid xl:grid-cols-[minmax(0,1fr)_24rem] gap-6 items-start">
          <ActaVista reunion={reunion} compromisos={compromisos} onCambio={cargar} segmentos={segmentos} />
          <Chat mensajes={mensajes} onPreguntar={(t) => orden("preguntar", t)} className="h-[34rem] xl:sticky xl:top-4" />
        </div>
      ) : (
        <div className="grid xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_21rem] lg:grid-cols-2 gap-5">
          <Panel titulo="Recomendaciones" className="h-[24rem] lg:h-[calc(100dvh-15rem)] lg:min-h-[28rem]">
            <Recomendaciones recs={recs} />
          </Panel>
          <Panel titulo="Transcripción" className="h-[24rem] lg:h-[calc(100dvh-15rem)] lg:min-h-[28rem]" plano>
            <Transcripcion segmentos={segmentos} estado={reunion.estado} />
          </Panel>
          <div className="lg:col-span-2 xl:col-span-1 flex flex-col gap-5 xl:h-[calc(100dvh-15rem)] xl:min-h-[28rem]">
            <Chat mensajes={mensajes} onPreguntar={(t) => orden("preguntar", t)} className="h-[22rem] xl:h-auto xl:flex-1 xl:min-h-0" />
            <Panel titulo="Situación" className="xl:max-h-[45%]">
              <Situacion reunion={reunion} />
            </Panel>
          </div>
        </div>
      )}
      {consumo && consumo.porTipo.length > 0 && <ConsumoClaude consumo={consumo} />}
    </div>
  );
}

const CONSULTA = { vivo: "Recomendaciones", chat: "Chat", acta: "Acta" };

function ConsumoClaude({ consumo: { porTipo, antes, despues } }: { consumo: Consumo }) {
  const n = (v: number) => v.toLocaleString("es-CO");
  const total = porTipo.reduce((t, x) => t + x.entrada + x.salida, 0);
  const cambio = (a?: number | null, b?: number | null) => (a == null || b == null ? null : `${a} % → ${b} %`);
  const cinco = cambio(antes?.sesion, despues?.sesion);
  const semana = cambio(antes?.semana, despues?.semana);
  return (
    <details className="bg-card border border-border rounded-xl px-4 py-3 text-sm">
      <summary className="cursor-pointer font-semibold">Consumo de Claude: {n(total)} tokens</summary>
      <table className="mt-3 w-full max-w-xl tabular-nums">
        <thead className="text-left text-muted-foreground">
          <tr><th className="font-medium py-1">Uso</th><th className="font-medium text-right">Consultas</th><th className="font-medium text-right">Enviados</th><th className="font-medium text-right">Recibidos</th></tr>
        </thead>
        <tbody>
          {porTipo.map((x) => (
            <tr key={x.tipo} className="border-t border-border">
              <td className="py-1">{CONSULTA[x.tipo]}</td><td className="text-right">{x.consultas}</td><td className="text-right">{n(x.entrada)}</td><td className="text-right">{n(x.salida)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {(cinco || semana) && (
        <p className="mt-3 text-muted-foreground">
          Tu plan durante la reunión: {[cinco && `5 horas, ${cinco}`, semana && `semana, ${semana}`].filter(Boolean).join("; ")}. Incluye cualquier otro uso de Claude en ese rato.
        </p>
      )}
    </details>
  );
}

function Panel({ titulo, className, plano, children }: { titulo: string; className?: string; plano?: boolean; children: React.ReactNode }) {
  return (
    <section className={cn("flex flex-col bg-card border border-border rounded-xl overflow-hidden", className)}>
      <h2 className="px-4 py-3 text-sm font-semibold border-b border-border shrink-0">{titulo}</h2>
      {plano ? children : <div className="flex-1 min-h-0 overflow-y-auto p-4">{children}</div>}
    </section>
  );
}

/** La más nueva, arriba y grande: se lee de reojo mientras alguien habla. */
function Recomendaciones({ recs }: { recs: Recomendacion[] }) {
  if (!recs.length)
    return <p className="text-sm text-muted-foreground">Aparecerán cuando haya suficiente conversación, más o menos cada minuto.</p>;
  return (
    <ol className="space-y-4" aria-live="polite">
      {[...recs].reverse().map((r, i) => (
        <li key={r.id} className={cn("pb-4 border-b border-border last:border-0", i > 1 && "opacity-70")}>
          <p className="flex items-baseline justify-between gap-2 text-xs">
            <span className={cn("font-bold", TIPO[r.tipo]?.c)}>{TIPO[r.tipo]?.t ?? "Nota"}</span>
            <span className="text-muted-foreground tabular-nums">{reloj(r.segundo)}</span>
          </p>
          <p className={cn("font-semibold mt-0.5", i === 0 ? "text-lg leading-snug" : "text-sm")}>{r.titulo}</p>
          <p className={cn("mt-1 whitespace-pre-line", i === 0 ? "text-base" : "text-sm")}>{r.texto}</p>
        </li>
      ))}
    </ol>
  );
}

function Lineas({ segmentos }: { segmentos: Segmento[] }) {
  return segmentos.map((s, i) => (
    <div key={s.id} className={cn(segmentos[i - 1]?.hablante !== s.hablante && "pt-3 first:pt-0")}>
      {segmentos[i - 1]?.hablante !== s.hablante && (
        <p className="text-xs">
          <span className="font-semibold text-primary">{s.hablante}</span>{" "}
          <span className="text-muted-foreground tabular-nums">{reloj(s.segundo)}</span>
        </p>
      )}
      <p className="text-sm leading-relaxed">{s.texto}</p>
    </div>
  ));
}

/** Sigue el final salvo que la persona haya subido a releer algo. */
function Transcripcion({ segmentos, estado }: { segmentos: Segmento[]; estado: string }) {
  const caja = React.useRef<HTMLDivElement>(null);
  const [pegado, setPegado] = React.useState(true);
  React.useEffect(() => {
    if (pegado && caja.current) caja.current.scrollTop = caja.current.scrollHeight;
  }, [segmentos, pegado]);

  return (
    <div className="relative flex-1 min-h-0">
      <div
        ref={caja}
        onScroll={(e) => {
          const c = e.currentTarget;
          setPegado(c.scrollHeight - c.scrollTop - c.clientHeight < 60);
        }}
        className="h-full overflow-y-auto p-4"
      >
        {segmentos.length ? (
          <Lineas segmentos={segmentos} />
        ) : (
          <p className="text-sm text-muted-foreground">
            {estado === "en_curso" ? "Escuchando. El texto sale en cuanto alguien hable." : "Aquí saldrá lo que se diga, con el nombre de cada persona."}
          </p>
        )}
      </div>
      {!pegado && (
        <button onClick={() => setPegado(true)} className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-secondary text-white text-xs font-semibold px-4 py-2 shadow">
          Ir a lo último
        </button>
      )}
    </div>
  );
}

function Situacion({ reunion }: { reunion: Reunion }) {
  const a = reunion.analisis;
  if (!a)
    return (
      <p className="text-sm text-muted-foreground whitespace-pre-line">
        {reunion.contexto_previo ? `Contexto previo: ${reunion.contexto_previo}` : "El propósito y los roles se irán llenando durante la llamada."}
      </p>
    );
  return (
    <div className="space-y-4 text-sm">
      {a.proposito && <Dato t="Propósito">{a.proposito}</Dato>}
      {a.tema_actual && <Dato t="Ahora">{a.tema_actual}</Dato>}
      {a.participantes.length > 0 && (
        <Dato t={`Participantes (${a.participantes.length})`}>
          <ul className="space-y-1">
            {a.participantes.map((p) => (
              <li key={p.nombre}><span className="font-semibold">{p.nombre}</span>: {p.rol}</li>
            ))}
          </ul>
        </Dato>
      )}
      {a.acuerdos.length > 0 && <Dato t="Acuerdos"><Vinetas items={a.acuerdos} /></Dato>}
      {a.preguntas_abiertas.length > 0 && <Dato t="Sin responder"><Vinetas items={a.preguntas_abiertas} /></Dato>}
    </div>
  );
}

function Dato({ t, children }: { t: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs font-semibold text-muted-foreground mb-0.5">{t}</p>
      <div>{children}</div>
    </div>
  );
}

function Vinetas({ items }: { items: string[] }) {
  return <ul className="list-disc pl-5 space-y-1">{items.map((i, k) => <li key={k}>{i}</li>)}</ul>;
}

function Chat({ mensajes, onPreguntar, className }: { mensajes: Mensaje[]; onPreguntar: (t: string) => Promise<boolean>; className?: string }) {
  const [texto, setTexto] = React.useState("");
  const fin = React.useRef<HTMLDivElement>(null);
  const ultimo = mensajes.at(-1);
  React.useEffect(() => {
    const caja = fin.current?.parentElement;
    if (caja) caja.scrollTop = caja.scrollHeight;
  }, [mensajes.length, ultimo?.respuesta]);

  const enviar = async (t: string) => {
    if (!t.trim()) return;
    setTexto("");
    if (!(await onPreguntar(t))) setTexto(t);
  };

  return (
    <section className={cn("flex flex-col bg-card border border-border rounded-xl overflow-hidden", className)}>
      <h2 className="px-4 py-3 text-sm font-semibold border-b border-border shrink-0">Pregúntale a la reunión</h2>
      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
        {!mensajes.length && (
          <div className="pnl-sugerencias flex flex-wrap gap-2">
            {["¿Qué fue lo último que dijeron?", "¿Qué me recomiendas responder?", "¿Qué hemos acordado?"].map((q) => (
              <button key={q} onClick={() => enviar(q)} className="rounded-lg border border-border bg-white px-3 py-2 text-sm text-left hover:border-primary/50">
                {q}
              </button>
            ))}
          </div>
        )}
        {mensajes.map((m) => (
          <div key={m.id} className="space-y-2 text-sm">
            <p className="ml-8 rounded-xl bg-primary text-white px-3 py-2 w-fit justify-self-end break-words">{m.pregunta}</p>
            <p className={cn("mr-4 whitespace-pre-line break-words", m.error && "text-destructive", m.respuesta === null && "text-muted-foreground")}>
              {m.respuesta ?? "Buscando en la reunión…"}
            </p>
          </div>
        ))}
        <div ref={fin} />
      </div>
      <form
        className="flex gap-2 border-t border-border p-3 shrink-0"
        onSubmit={(e) => {
          e.preventDefault();
          void enviar(texto);
        }}
      >
        <input value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Pregunta" placeholder="¿Qué dijo Laura del precio?" className={CAMPO} />
        <button aria-label="Enviar" disabled={!texto.trim()} className={cn(PRIMARIO, "px-3")}><SendHorizontal size={17} /></button>
      </form>
    </section>
  );
}

function ActaVista({ reunion, compromisos, segmentos, onCambio }: { reunion: Reunion; compromisos: Compromiso[]; segmentos: Segmento[]; onCambio: () => void }) {
  const a = reunion.acta!;
  const Lista = ({ t, items }: { t: string; items: string[] }) => (items.length ? <Seccion t={t}><Vinetas items={items} /></Seccion> : null);
  return (
    <article className="bg-card border border-border rounded-xl p-5 md:p-7 space-y-6 text-[15px] leading-relaxed min-w-0">
      <Seccion t="Resumen ejecutivo"><p className="whitespace-pre-line">{a.resumen_ejecutivo}</p></Seccion>
      <Seccion t="Pendientes">
        {compromisos.length ? <Pendientes items={compromisos} onCambio={onCambio} /> : <p className="text-muted-foreground">No quedaron pendientes.</p>}
      </Seccion>
      <Seccion t="Propósito"><p>{a.proposito}</p></Seccion>
      <Lista t="Objetivos" items={a.objetivos} />
      <Seccion t="Participantes">
        <ul className="space-y-2">
          {a.participantes.map((p) => (
            <li key={p.nombre}><span className="font-semibold">{p.nombre}</span>, {p.rol}. <span className="text-muted-foreground">{p.aportes}</span></li>
          ))}
        </ul>
      </Seccion>
      {a.temas.length > 0 && (
        <Seccion t="Temas tratados">
          <div className="space-y-3">
            {a.temas.map((t) => <div key={t.titulo}><h3 className="font-semibold">{t.titulo}</h3><p className="whitespace-pre-line">{t.desarrollo}</p></div>)}
          </div>
        </Seccion>
      )}
      <Lista t="Puntos clave" items={a.puntos_clave} />
      <Lista t="Decisiones" items={a.decisiones} />
      <Lista t="Hitos" items={a.hitos} />
      <Lista t="Próximos pasos" items={a.proximos_pasos} />
      <details>
        <summary className="cursor-pointer font-semibold text-primary">Transcripción literal</summary>
        <div className="mt-3 max-h-[30rem] overflow-y-auto"><Lineas segmentos={segmentos} /></div>
      </details>
    </article>
  );
}

function Seccion({ t, children }: { t: string; children: React.ReactNode }) {
  return <section><h2 className="text-base font-bold mb-1.5">{t}</h2>{children}</section>;
}
