"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUp, Banknote, CalendarClock, CalendarPlus, Check, FileSpreadsheet, FileText, History, ListTodo, Mail, MessageSquarePlus, Paperclip, Receipt, Square, Ticket, Trash2, UserPlus, Video, X } from "lucide-react";
import { avisar, confirmar, mensajeDe } from "@voltac/core/dialogos";
import { verDia } from "@voltac/core/fechas";
import { pedir } from "@voltac/core/pedir";
import { Fallo, Nota, Ventana } from "@voltac/core/piezas";
import { MODELOS, type Charla, type EstadoAsistente, type Modelo, type Propuesta, type Turno } from "@/lib/asistente/comun";
import { cn } from "@/lib/utils";
import { borrarCharla, detener, preguntar, resolver } from "./actions";
import "./asistente.css";

interface Datos {
  turnos: Turno[];
  charlas: Charla[];
  estado: EstadoAsistente;
}
const IDEAS = ["¿Qué tengo pendiente hoy?", "Resume los correos sin leer", "¿Quién me debe y desde cuándo?", "¿Cómo van los proyectos?", "Quiero hacer una cotización", "¿Cuánto ganó la empresa este año?"];
const vivo = (t?: Turno) => t?.estado === "cola" || t?.estado === "corriendo";

export function Asistente({ charla: primera, inicial, pide }: { charla: number | null; inicial: Datos; pide: string }) {
  const [charla, setCharla] = React.useState(primera);
  const [datos, setDatos] = React.useState(inicial);
  const [texto, setTexto] = React.useState(pide);
  const [adjunto, setAdjunto] = React.useState<{ id: number; nombre: string; rut: boolean } | null>(null);
  const [leyendo, setLeyendo] = React.useState(false);
  const elegir = React.useRef<HTMLInputElement>(null);
  const [modelo, setModelo] = React.useState<Modelo>("sonnet");
  const [enviando, setEnviando] = React.useState(false);
  const [error, setError] = React.useState("");
  const [historia, setHistoria] = React.useState(false);
  const caja = React.useRef<HTMLTextAreaElement>(null);
  React.useEffect(() => {
    if (pide && caja.current) caja.current.style.height = `${Math.min(200, caja.current.scrollHeight)}px`;
  }, [pide]);
  const fin = React.useRef<HTMLDivElement>(null);
  const ultimo = datos.turnos.at(-1);
  const pensando = vivo(ultimo);

  const traer = React.useCallback(async (id: number | null) => {
    try {
      const r = await (await fetch(`/api/asistente?charla=${id ?? ""}`, { cache: "no-store" })).json();
      if (r.success) setDatos(r.data);
    } catch {
      // Se intenta otra vez en la siguiente vuelta.
    }
  }, []);
  React.useEffect(() => {
    const reloj = setInterval(() => { if (document.visibilityState === "visible") void traer(charla); }, pensando ? 900 : 20_000);
    return () => clearInterval(reloj);
  }, [traer, charla, pensando]);

  const largo = `${datos.turnos.length}-${ultimo?.respuesta.length ?? 0}-${ultimo?.pasos.length ?? 0}-${ultimo?.propuestas.length ?? 0}`;
  const pegado = React.useRef(true);
  const datosAlAbrir = React.useRef(inicial.turnos.length > 0);
  React.useEffect(() => {
    const e = fin.current;
    if (!e) return;
    // Acompaña el texto solo si se está mirando el final.
    if (pegado.current) e.scrollIntoView({ block: "end" });
  }, [largo]);
  React.useEffect(() => {
    const mira = () => { pegado.current = (fin.current?.getBoundingClientRect().top ?? 0) < window.innerHeight + 80; };
    // Al abrir una conversación, el navegador acomoda la página después de pintarla.
    const reloj = setTimeout(() => { if (pegado.current && datosAlAbrir.current) fin.current?.scrollIntoView({ block: "end" }); document.addEventListener("scroll", mira, { capture: true, passive: true }); }, 250);
    return () => {
      clearTimeout(reloj);
      document.removeEventListener("scroll", mira, { capture: true });
    };
  }, []);

  const abrir = (id: number | null) => {
    setCharla(id);
    setHistoria(false);
    setError("");
    pegado.current = true;
    setDatos((d) => ({ ...d, turnos: [] }));
    window.history.replaceState(null, "", id ? `/admin/asistente?charla=${id}` : "/admin/asistente");
    if (id) void traer(id);
    else caja.current?.focus();
  };
  const mandar = async (t = texto) => {
    if ((!t.trim() && !adjunto) || enviando || pensando || leyendo) return;
    setEnviando(true);
    setError("");
    const r = await preguntar(charla, t, modelo, adjunto?.id ?? null).catch(() => ({ error: "No hay conexión. Intenta de nuevo.", charla: undefined }));
    setEnviando(false);
    if (r.error) return setError(r.error);
    setTexto("");
    setAdjunto(null);
    if (caja.current) caja.current.style.height = "";
    if (r.charla !== charla) {
      setCharla(r.charla!);
      window.history.replaceState(null, "", `/admin/asistente?charla=${r.charla}`);
    }
    pegado.current = true;
    await traer(r.charla!);
  };
  const adjuntar = async (f?: File) => {
    if (!f) return;
    setLeyendo(true);
    setError("");
    try {
      const archivo = new FormData();
      archivo.set("file", f);
      setAdjunto(await pedir("/api/asistente/adjunto", { metodo: "POST", archivo }));
      caja.current?.focus();
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setLeyendo(false);
      if (elegir.current) elegir.current.value = "";
    }
  };
  const quitar = async (c: Charla) => {
    if (!(await confirmar({ titulo: "¿Borrar esta conversación?", texto: c.titulo, aceptar: "Borrar", peligro: true }))) return;
    await borrarCharla(c.id);
    if (c.id === charla) abrir(null);
    void traer(c.id === charla ? null : charla);
  };

  const lista = (
    <nav aria-label="Conversaciones" className="asi-lista">
      <button type="button" onClick={() => abrir(null)}><MessageSquarePlus size={18} aria-hidden="true" /> <span>Nueva conversación</span></button>
      <ul>{datos.charlas.map((c) => <li key={c.id}><button type="button" aria-current={c.id === charla ? "page" : undefined} onClick={() => abrir(c.id)}><span>{c.titulo}</span></button><button type="button" aria-label={`Borrar «${c.titulo}»`} onClick={() => void quitar(c)}><Trash2 size={16} /></button></li>)}</ul>
    </nav>
  );

  return (
    <div className="asi">
      <div className="pnl-cartel asi-cartel">
        <h1 className="text-3xl font-black tracking-tight text-secondary">Asistente</h1>
        <button type="button" className="asi-historia" onClick={() => setHistoria(true)}><History size={18} /> Conversaciones</button>
      </div>
      <div className="asi-marco">
        <aside>{lista}<Consumo estado={datos.estado} /></aside>
        <section aria-label="Conversación">
          <div className="asi-hilo" aria-live="polite">
            {!datos.turnos.length && !charla && (
              <div className="asi-inicio">
                <h2>¿Qué necesitas?</h2>
                <p>Lee todo el panel y te contesta. Lo que cambie algo, como enviar un correo, te lo muestra antes para que lo apruebes.</p>
                <ul>{IDEAS.map((i) => <li key={i}><button type="button" onClick={() => void mandar(i)}>{i}</button></li>)}</ul>
              </div>
            )}
            {datos.turnos.map((t) => <Vuelta key={t.id} t={t} listo={() => void traer(charla)} repetir={() => void mandar(t.pregunta)} />)}
            <div ref={fin} className="asi-fin" />
          </div>
          <div className="asi-pie">
            {error && <Fallo texto={error} />}
            {!datos.estado.conectado && <Nota>El servicio del asistente no está conectado. Lo que escribas se responde apenas vuelva.</Nota>}
            {(adjunto || leyendo) && <p className="asi-adjunto"><FileText size={17} aria-hidden="true" /> <span>{leyendo ? "Leyendo el archivo…" : `${adjunto!.nombre}${adjunto!.rut ? " · RUT leído" : ""}`}</span>{adjunto && <button type="button" aria-label="Quitar el archivo" onClick={() => setAdjunto(null)}><X size={16} /></button>}</p>}
            <form onSubmit={(e) => { e.preventDefault(); void mandar(); }} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void adjuntar(e.dataTransfer.files[0]); }}>
              <input ref={elegir} type="file" hidden accept=".pdf,.xml,.csv,.txt" onChange={(e) => void adjuntar(e.target.files?.[0])} />
              <button type="button" className="asi-clip" aria-label="Adjuntar un archivo" disabled={leyendo} onClick={() => elegir.current?.click()}><Paperclip size={19} /></button>
              <textarea ref={caja} rows={1} value={texto} aria-label="Escribe al asistente" placeholder="Pregunta o pide algo" onChange={(e) => { setTexto(e.target.value); e.target.style.height = ""; e.target.style.height = `${Math.min(200, e.target.scrollHeight)}px`; }} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia("(pointer: fine)").matches) { e.preventDefault(); void mandar(); } }} />
              <div>
                <label><span className="sr-only">Cuánto piensa</span><select value={modelo} onChange={(e) => setModelo(e.target.value as Modelo)}>{Object.entries(MODELOS).map(([m, n]) => <option key={m} value={m}>{n}</option>)}</select></label>
                {pensando ? <button type="button" className="asi-enviar" aria-label="Detener" onClick={async () => { await detener(ultimo!.id); void traer(charla); }}><Square size={17} fill="currentColor" /></button> : <button type="submit" className="asi-enviar" aria-label="Enviar" disabled={(!texto.trim() && !adjunto) || enviando || leyendo}><ArrowUp size={21} /></button>}
              </div>
            </form>
          </div>
        </section>
      </div>
      {historia && <Ventana titulo="Conversaciones" ancho="max-w-md" alCerrar={() => setHistoria(false)}><div className="pnl-hoja-cuerpo p-4">{lista}<Consumo estado={datos.estado} /></div></Ventana>}
    </div>
  );
}

const miles = (n: number) => (n >= 1e6 ? `${(n / 1e6).toLocaleString("es-CO", { maximumFractionDigits: 1 })} M` : n >= 1000 ? `${Math.round(n / 1000).toLocaleString("es-CO")} mil` : String(n));

/** Claude Code dice la fecha en inglés: «Jan 2, 2027, 4pm». */
function enEspanol(s: string) {
  const MESES: Record<string, string> = { Jan: "ene", Apr: "abr", Aug: "ago", Dec: "dic" };
  return s.replace(/^([A-Z][a-z]{2}) (\d+)(?:, \d{4})?/, (_, m: string, d: string) => `${d} ${MESES[m] ?? m.toLowerCase()}`).replace(/(\d)(am|pm)\b/, (_, n: string, x: string) => `${n} ${x[0]}. m.`);
}

function Consumo({ estado: { cuota: c, mes } }: { estado: EstadoAsistente }) {
  const Barra = (rotulo: string, usado: number | null, reinicia: string | null) => usado !== null && (
    <div key={rotulo}><span><b>{rotulo}</b> {usado} %</span><i role="img" aria-label={`${usado} % usado`}><i style={{ width: `${Math.min(100, usado)}%`, background: usado > 85 ? "#c70f41" : undefined }} /></i>{reinicia && <small>Se renueva: {enEspanol(reinicia)}</small>}</div>
  );
  return (
    <div className="asi-consumo">
      <h3>Uso de tu plan de Claude</h3>
      {c ? <>{Barra("Sesión", c.sesion, c.sesion_reinicia)}{Barra("Semana", c.semana, c.semana_reinicia)}</> : <small>Se ve después de la primera pregunta.</small>}
      <small>El asistente, en 30 días: {mes.preguntas} {mes.preguntas === 1 ? "pregunta" : "preguntas"}, {miles(mes.entrada + mes.salida)} tokens.</small>
    </div>
  );
}

function Vuelta({ t, listo, repetir }: { t: Turno; listo: () => void; repetir: () => void }) {
  const [pasos, setPasos] = React.useState(false);
  const corre = vivo(t);
  return (
    <article className="asi-vuelta">
      <p className="asi-pregunta">{t.pregunta}</p>
      {corre ? <p className="asi-paso">{t.estado === "cola" ? "En fila…" : `${t.pasos.at(-1) ?? "Pensando"}…`}</p> : t.pasos.length > 0 && <button type="button" className="asi-paso" aria-expanded={pasos} onClick={() => setPasos(!pasos)}>{pasos ? [...new Set(t.pasos)].join(" · ") : `Consultó ${t.pasos.length} ${t.pasos.length === 1 ? "vez" : "veces"} el panel`}</button>}
      {t.respuesta && <div className="asi-respuesta"><Texto texto={t.respuesta} /></div>}
      {t.propuestas.map((p) => <Tarjeta key={p.id} p={p} listo={listo} />)}
      {t.estado === "detenido" && <p className="asi-paso">Lo detuviste.</p>}
      {t.estado === "error" && <Fallo texto={t.error || "No se pudo responder."} reintentar={repetir} />}
    </article>
  );
}

const CLASE: Record<string, { nombre: string; icono: typeof Mail; hacer: string }> = {
  correo: { nombre: "Correo", icono: Mail, hacer: "Enviar" },
  recordatorio: { nombre: "Recordatorio", icono: CalendarPlus, hacer: "Poner en el calendario" },
  reunion: { nombre: "Reunión", icono: Video, hacer: "Agendar" },
  ticket: { nombre: "Ticket", icono: Ticket, hacer: "Crear el ticket" },
  tarea: { nombre: "Tarea", icono: ListTodo, hacer: "Crear la tarea" },
  tercero: { nombre: "Cliente o proveedor", icono: UserPlus, hacer: "Crear la ficha" },
  cotizacion: { nombre: "Cotización", icono: FileSpreadsheet, hacer: "Crear la cotización" },
  propuesta: { nombre: "Propuesta comercial", icono: FileText, hacer: "Guardar la propuesta" },
  factura: { nombre: "Factura", icono: Receipt, hacer: "Crear la factura" },
  pago: { nombre: "Pago", icono: Banknote, hacer: "Registrar el pago" },
  movimiento: { nombre: "Movimiento", icono: Banknote, hacer: "Anotarlo" },
  mover: { nombre: "Cambio de fecha", icono: CalendarClock, hacer: "Cambiar la fecha" },
};

/** Los ítems y los totales de un documento, como los calculó el servidor. */
function Pares({ filas, cuentas }: { filas: unknown; cuentas?: boolean }) {
  if (!Array.isArray(filas) || !filas.length) return null;
  return <dl className="asi-pares" data-cuentas={cuentas}>{(filas as [string, string][]).map(([k, v], i) => <div key={i}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
}

function Tarjeta({ p, listo }: { p: Propuesta; listo: () => void }) {
  const [ocupada, setOcupada] = React.useState(false);
  const c = CLASE[p.clase] ?? CLASE.recordatorio;
  const d = p.datos as Record<string, string | number | null>;
  const cuando = d.dia ? `${verDia(String(d.dia), { weekday: "long", day: "numeric", month: "long" })}${d.hora ? `, ${d.hora}` : ""}` : d.termina ? `Hasta el ${verDia(String(d.termina), { day: "numeric", month: "long" })}` : "";
  const resolverla = async (que: "aprobar" | "borrador" | "rechazar") => {
    setOcupada(true);
    const r = await resolver(p.id, que).catch(() => ({ error: "No hay conexión. Intenta de nuevo.", dicho: undefined }));
    setOcupada(false);
    if (r.error) avisar(r.error, "mal");
    listo();
  };
  const abierta = p.estado === "pendiente" || p.estado === "error";
  return (
    <section className="asi-tarjeta" data-estado={p.estado} aria-label={`Propuesta: ${c.nombre}`}>
      <header><c.icono size={19} aria-hidden="true" /><b>{c.nombre}</b>{!abierta && <span>{p.estado === "hecha" ? <><Check size={16} /> Hecho</> : p.estado === "rechazada" ? "Descartado" : "Haciéndolo…"}</span>}</header>
      <div>
        {p.clase === "correo" ? (
          <><p><small>Para</small> {d.para}</p>{d.cc && <p><small>Copia</small> {d.cc}</p>}<h4>{d.asunto}</h4><div className="asi-tarjeta__texto">{d.texto}</div></>
        ) : (
          <><h4>{d.titulo}</h4>{cuando && <p>{cuando}</p>}{d.nota && <p>{d.nota}</p>}<Pares filas={p.datos.renglones} /><Pares filas={p.datos.cuentas} cuentas />{(d.detalle || d.notas || d.contexto) && <div className="asi-tarjeta__texto">{d.detalle || d.notas || d.contexto}</div>}{d.enlace && <p className="break-all">{d.enlace}</p>}{d.prioridad && <p>Prioridad {String(d.prioridad).toLowerCase()}</p>}</>
        )}
        {p.dicho && <p className={cn("asi-dicho", p.estado === "error" && "text-red-700")}>{p.dicho}</p>}
      </div>
      {abierta && (
        <footer>
          <button type="button" disabled={ocupada} onClick={() => void resolverla("aprobar")}>{c.hacer}</button>
          {p.clase === "correo" && <button type="button" disabled={ocupada} onClick={() => void resolverla("borrador")}>Dejar en borradores</button>}
          <button type="button" disabled={ocupada} onClick={() => void resolverla("rechazar")}><X size={17} /> Descartar</button>
        </footer>
      )}
    </section>
  );
}

/* ── El texto de la respuesta ─────────────────────────────────────────── */

/** Negritas, enlaces y código. Los enlaces solo llevan a pantallas del panel o a páginas https. */
function enLinea(s: string): React.ReactNode[] {
  return s.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\))/g).map((p, i) => {
    if (p.startsWith("**")) return <strong key={i}>{enLinea(p.slice(2, -2))}</strong>;
    if (p.startsWith("`") && p.length > 1) return <code key={i}>{p.slice(1, -1)}</code>;
    const e = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(p);
    if (!e) return p;
    if (/^\/(?!\/)/.test(e[2])) return <Link key={i} href={e[2]}>{e[1]}</Link>;
    return /^https:\/\//.test(e[2]) ? <a key={i} href={e[2]} target="_blank" rel="noreferrer" title={e[2]}>{e[1]}</a> : e[1];
  });
}
function Texto({ texto }: { texto: string }) {
  const piezas: React.ReactNode[] = [];
  const lineas = texto.split("\n");
  for (let i = 0; i < lineas.length; ) {
    const l = lineas[i];
    const deLista = /^\s*(?:[-*•]|\d+[.)])\s+/;
    if (!l.trim()) i++;
    else if (/^\s*\|/.test(l)) {
      const filas: string[][] = [];
      for (; i < lineas.length && /^\s*\|/.test(lineas[i]); i++) if (!/^[\s|:-]+$/.test(lineas[i])) filas.push(lineas[i].trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim()));
      piezas.push(<div key={i} className="asi-tabla"><table><thead><tr>{filas[0]?.map((c, k) => <th key={k}>{enLinea(c)}</th>)}</tr></thead><tbody>{filas.slice(1).map((f, k) => <tr key={k}>{f.map((c, j) => <td key={j}>{enLinea(c)}</td>)}</tr>)}</tbody></table></div>);
    } else if (/^#{1,4}\s/.test(l)) {
      piezas.push(<h3 key={i}>{enLinea(l.replace(/^#+\s*/, ""))}</h3>);
      i++;
    } else if (deLista.test(l)) {
      const items: string[] = [];
      const numerada = /^\s*\d/.test(l);
      for (; i < lineas.length && (deLista.test(lineas[i]) || (/^\s{2,}\S/.test(lineas[i]) && items.length)); i++) {
        if (deLista.test(lineas[i])) items.push(lineas[i].replace(deLista, ""));
        else items[items.length - 1] += ` ${lineas[i].trim()}`;
      }
      const L = numerada ? "ol" : "ul";
      piezas.push(<L key={i}>{items.map((x, k) => <li key={k}>{enLinea(x)}</li>)}</L>);
    } else {
      const parrafo: string[] = [];
      for (; i < lineas.length && lineas[i].trim() && !deLista.test(lineas[i]) && !/^(#{1,4}\s|\s*\|)/.test(lineas[i]); i++) parrafo.push(lineas[i]);
      piezas.push(<p key={i}>{enLinea(parrafo.join(" "))}</p>);
    }
  }
  return <>{piezas}</>;
}
