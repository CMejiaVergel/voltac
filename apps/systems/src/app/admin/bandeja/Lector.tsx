"use client";

import * as React from "react";
import Link from "next/link";
import { Archive, ArrowLeft, Bot, Building2, CalendarPlus, ChevronDown, Download, FileText, FolderInput, Forward, FolderKanban, Inbox, Mail, MoreHorizontal, Reply, ReplyAll, ShieldAlert, ShieldCheck, Star, Ticket, Trash2 } from "lucide-react";
import { avisar } from "@voltac/core/dialogos";
import { diaDe, hoy, verDia, verInstante } from "@voltac/core/fechas";
import { CAMPO, Campo, Cargando, Fallo, PieFormulario, Ventana } from "@voltac/core/piezas";
import { aTexto, direcciones, pesoCorto, type Abierto } from "@/lib/bandeja/comun";
import { FormularioEmpresa } from "@voltac/core/gestion/ui/FormulariosEmpresa";
import { FormularioProyecto } from "@voltac/core/gestion/ui/FormularioProyecto";
import { FormularioTicket } from "@voltac/core/gestion/ui/FormularioTicket";
import { confiar, guardarRegla, marcar, ordenar, reclasificar, responderInvitacion } from "./actions";
import { colorDe, inicial, type Entorno } from "./client";
import type { Arranque } from "./Redactar";

/** Los correos gratuitos no dicen de qué empresa es alguien. */
const GRATUITOS = /^(gmail|hotmail|outlook|yahoo|icloud|live|proton|protonmail|msn|aol)\./i;

export function Lector({ id, entorno, volver, escribir, mover, alLeer, refrescar }: { id: number; entorno: Entorno; volver: () => void; escribir: (a: Arranque) => void; mover: (que: Parameters<typeof marcar>[1], dicho: string) => void; alLeer: () => void; refrescar: () => void }) {
  const [hilo, setHilo] = React.useState<Abierto[] | null>(null);
  const [error, setError] = React.useState("");
  const [abiertos, setAbiertos] = React.useState<number[]>([]);
  const [hace, setHace] = React.useState<"" | "ordenar" | "empresa" | "ticket" | "proyecto">("");
  const [menu, setMenu] = React.useState(false);
  const leido = React.useRef(alLeer);
  React.useEffect(() => { leido.current = alLeer; });

  const cargar = React.useCallback(async (cual = id) => {
    try {
      const r = await (await fetch(`/api/bandeja/datos?abrir=${cual}`, { cache: "no-store" })).json();
      if (!r.success) return setError(r.error);
      const nuevos = r.data as Abierto[];
      setHilo((h) => nuevos.map((m) => ({ ...m, cuerpo: m.cuerpo ?? h?.find((x) => x.id === m.id)?.cuerpo ?? null! })));
      setError("");
      return nuevos;
    } catch {
      setError("No hay conexión. Revisa el internet e intenta de nuevo.");
    }
  }, [id]);
  React.useEffect(() => {
    void cargar().then((h) => {
      if (!h) return;
      const sinLeer = h.filter((m) => !m.leido && m.carpeta !== "enviados").map((m) => m.id);
      setAbiertos([...new Set([h.at(-1)!.id, id, ...sinLeer])]);
      if (sinLeer.length) void marcar(sinLeer, { leido: true }, false).then((r) => !r.error && leido.current());
    });
  }, [cargar, id]);

  if (error && !hilo) return <div className="p-4"><button type="button" className="cor-volver" onClick={volver}><ArrowLeft size={20} /> Volver</button><Fallo texto={error} reintentar={() => void cargar()} /></div>;
  if (!hilo) return <Cargando texto="Abriendo…" />;

  const ultimo = hilo.at(-1)!;
  // Se responde a lo último que escribió la otra persona, no a lo propio.
  const suyo = [...hilo].reverse().find((m) => m.carpeta !== "enviados") ?? ultimo;
  const empresa = entorno.empresas.find((e) => e.id === (suyo.empresa_id ?? ultimo.empresa_id));
  const asunto = hilo[0].asunto || "Sin asunto";
  const buzon = entorno.cuenta.buzones.find((b) => b.id === ultimo.buzon_id);
  const propias = new Set(buzon ? [buzon.direccion, ...buzon.remitentes.map((r) => r.correo)] : []);
  const varios = direcciones(`${suyo.para},${suyo.cc}`).filter((d) => !propias.has(d.correo) && d.correo !== suyo.de).length > 0;
  const dominio = suyo.otro.split("@")[1] ?? "";
  const carpeta = ultimo.carpeta;
  const cerrarMenu = (f: () => void) => () => { setMenu(false); f(); };
  const { puede } = entorno;

  return (
    <>
      <header className="cor-lector__barra">
        <button type="button" className="cor-volver" aria-label="Volver a la lista" onClick={volver}><ArrowLeft size={22} /></button>
        <span className="cor-lector__botones">
          {carpeta === "entrada" || carpeta === "enviados" ? <button type="button" onClick={() => mover({ carpeta: "archivo" }, "Archivado.")} aria-label="Archivar" title="Archivar"><Archive size={19} /></button> : <button type="button" onClick={() => mover({ carpeta: "entrada" }, "Volvió a la entrada.")} aria-label="Devolver a la entrada" title="Devolver a la entrada"><Inbox size={19} /></button>}
          {carpeta !== "papelera" && <button type="button" onClick={() => mover({ carpeta: "papelera" }, "Está en la papelera.")} aria-label="A la papelera" title="A la papelera"><Trash2 size={19} /></button>}
          <button type="button" onClick={() => { mover({ leido: false }, ""); volver(); }} aria-label="Marcar como no leído" title="Marcar como no leído"><Mail size={19} /></button>
          <button type="button" aria-pressed={!!hilo.some((m) => m.destacado)} onClick={() => { const si = !hilo.some((m) => m.destacado); mover({ destacado: si }, ""); setHilo(hilo.map((m) => ({ ...m, destacado: Number(si) }))); }} aria-label="Destacar" title="Destacar"><Star size={19} fill={hilo.some((m) => m.destacado) ? "currentColor" : "none"} /></button>
          <button type="button" onClick={() => setHace("ordenar")} className="cor-ancho"><FolderInput size={19} /> <span>Ordenar</span></button>
          <span className="cor-menu">
            <button type="button" aria-expanded={menu} aria-label="Más acciones" title="Más acciones" onClick={() => setMenu(!menu)}><MoreHorizontal size={20} /></button>
            {menu && (
              <>
                <i onClick={() => setMenu(false)} aria-hidden="true" />
                <span role="menu">
                  {puede.gestion && <button type="button" role="menuitem" onClick={cerrarMenu(() => setHace("ticket"))}><Ticket size={18} /> Crear un ticket</button>}
                  {puede.gestion && <button type="button" role="menuitem" onClick={cerrarMenu(() => setHace("proyecto"))}><FolderKanban size={18} /> Crear un proyecto</button>}
                  {puede.contabilidad && <Link role="menuitem" href="/admin/accounting/cotizaciones"><FileText size={18} /> Hacer una cotización</Link>}
                  <Link role="menuitem" href="/admin/calendario?nuevo=1"><CalendarPlus size={18} /> Agendar algo</Link>
                  {puede.clientes && !empresa && <button type="button" role="menuitem" onClick={cerrarMenu(() => setHace("empresa"))}><Building2 size={18} /> Crear la empresa</button>}
                  {carpeta === "spam" ? <button type="button" role="menuitem" onClick={cerrarMenu(() => mover({ carpeta: "entrada" }, "Volvió a la entrada."))}><ShieldCheck size={18} /> No es spam</button> : <button type="button" role="menuitem" onClick={cerrarMenu(() => mover({ carpeta: "spam" }, "Quedó como spam."))}><ShieldAlert size={18} /> Es spam</button>}
                </span>
              </>
            )}
          </span>
        </span>
      </header>

      <div className="cor-lector__cuerpo">
        <div className="cor-asunto">
          <h2>{asunto}</h2>
          {empresa ? <Link href={`/admin/clientes/${empresa.id}`} style={{ background: colorDe("", empresa).fondo, color: colorDe("", empresa).tinta }}>{empresa.nombre}</Link> : puede.clientes && carpeta !== "spam" && carpeta !== "papelera" && <button type="button" onClick={() => setHace("ordenar")}>Sin empresa</button>}
        </div>

        {hilo.filter((m) => m.reunion && m.carpeta === "entrada").slice(-1).map((m) => <Invitacion key={m.id} m={m} entorno={entorno} listo={() => { void cargar(); refrescar(); }} />)}

        {hilo.map((m) => (
          <Uno key={m.id} m={m} entorno={entorno} abierto={abiertos.includes(m.id)} solo={hilo.length === 1} alternar={() => {
            setAbiertos((a) => (a.includes(m.id) ? a.filter((x) => x !== m.id) : [...a, m.id]));
            if (m.cuerpo === null) void cargar(m.id);
          }} />
        ))}

        <div className="cor-responder">
          <button type="button" onClick={() => escribir({ modo: "responder", de: suyo })}><Reply size={19} /> Responder</button>
          {varios && <button type="button" onClick={() => escribir({ modo: "todos", de: suyo })}><ReplyAll size={19} /> A todos</button>}
          <button type="button" onClick={() => escribir({ modo: "reenviar", de: ultimo })}><Forward size={19} /> Reenviar</button>
        </div>
      </div>

      {hace === "ordenar" && <Ordenar m={suyo} entorno={entorno} alCerrar={() => setHace("")} crear={puede.clientes ? () => setHace("empresa") : undefined} listo={() => { void cargar(); refrescar(); }} />}
      {hace === "empresa" && (
        <FormularioEmpresa sugerida={GRATUITOS.test(dominio) ? {} : { nombre: dominio.split(".")[0].replace(/^./, (c) => c.toUpperCase()), dominios: dominio }} alCerrar={() => setHace("")} alGuardar={async (empresa_id) => { await ordenar([suyo.id], { empresa_id }); await reclasificar(); void cargar(); refrescar(); }} />
      )}
      {hace === "ticket" && <FormularioTicket nuevo={{ titulo: asunto.replace(/^((re|fwd?|rv)\s*:\s*)+/i, ""), detalle: aTexto(suyo.cuerpo ?? "").slice(0, 1500), empresa_id: empresa?.id ?? null, reporta: suyo.de_nombre, correo: suyo.otro, correo_ref: String(suyo.id) }} empresas={entorno.empresas} proyectos={entorno.proyectos} alCerrar={() => setHace("")} />}
      {hace === "proyecto" && <FormularioProyecto empresas={entorno.empresas} empresa={empresa?.id} alCerrar={() => setHace("")} />}
    </>
  );
}

function Uno({ m, entorno, abierto, solo, alternar }: { m: Abierto; entorno: Entorno; abierto: boolean; solo: boolean; alternar: () => void }) {
  const [imagenes, setImagenes] = React.useState(m.confiado);
  const [mas, setMas] = React.useState(false);
  const mio = m.carpeta === "enviados";
  const empresa = entorno.empresas.find((e) => e.id === m.empresa_id);
  const color = mio ? { fondo: "#12132b", tinta: "#fff" } : colorDe(m.otro, empresa);
  const buzon = entorno.cuenta.buzones.find((b) => b.id === m.buzon_id);
  const quien = mio ? buzon?.nombre || "Voltac" : m.de_nombre || m.de;
  const dia = diaDe(m.en);
  const remotas = /<img[^>]+src\s*=\s*["']?https?:|url\(\s*["']?https?:/i.test(m.cuerpo ?? "");
  const sueltos = m.archivos.filter((a) => !a.dentro);
  return (
    <article className="cor-uno" data-abierto={abierto ? "" : undefined}>
      <header>
        {mio && buzon?.foto ? <img src={buzon.foto} alt="" className="cor-inicial" /> : <span className="cor-inicial" style={{ background: color.fondo, color: color.tinta }}>{inicial(quien)}</span>}
        <button type="button" className="cor-uno__quien" onClick={() => (solo ? setMas(!mas) : alternar())} aria-expanded={solo ? mas : abierto}>
          <b>{quien}</b>
          <span>{abierto ? `Para ${direcciones(m.para).map((d) => d.nombre || d.correo).join(", ") || "nadie visible"}` : m.resumen}</span>
        </button>
        <time title={verInstante(m.en)}>{dia === hoy() ? verInstante(m.en, { hour: "numeric", minute: "2-digit" }) : verInstante(m.en, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</time>
        {abierto && <button type="button" className="cor-uno__mas" aria-label="Ver los detalles del envío" aria-expanded={mas} onClick={() => setMas(!mas)}><ChevronDown size={18} /></button>}
      </header>
      {abierto && mas && (
        <dl className="cor-detalles">
          <dt>De</dt><dd>{m.de_nombre && `${m.de_nombre} · `}{m.de}</dd>
          <dt>Para</dt><dd>{m.para || "—"}</dd>
          {m.cc && <><dt>Copia</dt><dd>{m.cc}</dd></>}
          <dt>Fecha</dt><dd>{verInstante(m.en, { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit" })}</dd>
          {!!m.guardado && <><dt>Dónde está</dt><dd>En tu servidor. Ya no ocupa espacio en Zoho.</dd></>}
        </dl>
      )}
      {abierto && (
        <>
          {remotas && !imagenes && (
            <p className="cor-imagenes">
              <span>Las imágenes de internet están ocultas: pueden avisarle al remitente que lo abriste.</span>
              <button type="button" onClick={() => setImagenes(true)}>Mostrarlas</button>
              <button type="button" onClick={() => { setImagenes(true); void confiar(m.de); }}>Siempre de {m.de}</button>
            </p>
          )}
          {m.cuerpo === null ? <Cargando /> : <Cuerpo m={m} imagenes={imagenes} letra={entorno.herramientas.ajustes.letra} />}
          {sueltos.length > 0 && (
            <ul className="cor-archivos">
              {sueltos.map((a) => {
                const visible = /\.(png|jpe?g|gif|webp|pdf)$/i.test(a.nombre);
                return (
                  <li key={a.id}>
                    <a href={`/api/bandeja/adjunto/${a.id}${visible ? "?ver" : ""}`} target={visible ? "_blank" : undefined} rel="noreferrer"><FileText size={20} aria-hidden="true" /><span><b>{a.nombre}</b><small>{pesoCorto(a.peso)}</small></span></a>
                    {visible && <a href={`/api/bandeja/adjunto/${a.id}`} aria-label={`Descargar ${a.nombre}`} title="Descargar"><Download size={18} /></a>}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </article>
  );
}

/**
 * El texto de un desconocido, en una caja aparte: sin programas, sin formularios y sin poder tocar
 * el panel. Las imágenes de internet solo cargan si se permite.
 */
function Cuerpo({ m, imagenes, letra }: { m: Abierto; imagenes: boolean; letra: number }) {
  const marco = React.useRef<HTMLIFrameElement>(null);
  const [alto, setAlto] = React.useState(120);
  const [cita, setCita] = React.useState(false);
  const { html, hayCita } = React.useMemo(() => {
    const doc = new DOMParser().parseFromString(m.cuerpo || "<p>Este correo no trae texto.</p>", "text/html");
    doc.querySelectorAll("script, meta, base, link, iframe, object, embed, form, input, button, textarea, select, noscript, template, svg, math").forEach((e) => (e.tagName === "FORM" ? e.replaceWith(...e.childNodes) : e.remove()));
    doc.querySelectorAll("*").forEach((e) => {
      for (const a of [...e.attributes]) if (/^on/i.test(a.name) || a.name === "srcdoc" || (/^(href|src|action|background)$/i.test(a.name) && /^\s*(javascript|vbscript|data:text)/i.test(a.value))) e.removeAttribute(a.name);
    });
    doc.querySelectorAll("a[href]").forEach((a) => { a.setAttribute("target", "_blank"); a.setAttribute("rel", "noopener noreferrer"); });
    doc.querySelectorAll("img").forEach((i) => {
      const src = i.getAttribute("src") ?? "";
      const cid = /^cid:(.+)$/i.exec(src)?.[1];
      const suyo = cid ? m.archivos.find((a) => a.cid === cid || a.nombre === cid.split("@")[0]) : undefined;
      if (suyo) i.setAttribute("src", `/api/bandeja/adjunto/${suyo.id}?ver`);
      else if (cid || src.startsWith("/")) i.remove();
    });
    const citas = [...doc.querySelectorAll(".gmail_quote, .zmail_extra, blockquote, #divRplyFwdMsg")].filter((e) => !e.parentElement?.closest(".gmail_quote, .zmail_extra, blockquote"));
    // Si todo el correo es una cita, no hay nada que esconder.
    const restante = (doc.body.textContent ?? "").trim().length - citas.reduce((n, e) => n + (e.textContent ?? "").trim().length, 0);
    const hayCita = citas.length > 0 && restante > 10;
    if (hayCita && !cita) citas.forEach((e) => e.setAttribute("style", "display:none!important"));
    const estilos = [...doc.querySelectorAll("style")].map((s) => s.textContent).join("\n");
    const origen = window.location.origin;
    const csp = `default-src 'none'; style-src 'unsafe-inline'; img-src ${origen}/api/bandeja/adjunto/ ${origen}/api/uploads/ data:${imagenes ? " https: http:" : ""}; font-src data:`;
    return {
      hayCita,
      html: `<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="${csp}"><meta name="viewport" content="width=device-width"><style>html{overflow-x:auto;overflow-y:hidden}body{margin:0;padding:4px 2px 12px;font:${letra}px/1.55 Arial,Helvetica,sans-serif;color:#17181f;overflow-wrap:anywhere}img{max-width:100%;height:auto}a{color:#0a57f5}pre{white-space:pre-wrap}table{max-width:100%}</style><style>${estilos.replace(/<\/style/gi, "")}</style></head><body>${doc.body.innerHTML}</body></html>`,
    };
  }, [m.cuerpo, m.archivos, imagenes, letra, cita]);

  const medir = () => {
    const d = marco.current?.contentDocument;
    if (d?.body) setAlto(Math.max(40, Math.ceil(Math.max(d.body.getBoundingClientRect().height, d.body.scrollHeight)) + (d.documentElement.scrollWidth > d.documentElement.clientWidth ? 18 : 2)));
  };
  React.useEffect(() => {
    const alCambiar = () => medir();
    window.addEventListener("resize", alCambiar);
    return () => window.removeEventListener("resize", alCambiar);
  }, []);
  return (
    <div className="cor-cuerpo">
      <iframe ref={marco} title="Texto del correo" sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox" srcDoc={html} style={{ height: alto }} onLoad={() => {
        medir();
        // Cada imagen que termina de cargar cambia el alto.
        const d = marco.current?.contentDocument;
        d?.querySelectorAll("img").forEach((i) => i.addEventListener("load", medir));
        // La letra puede acomodarse un instante después de cargar.
        requestAnimationFrame(() => requestAnimationFrame(medir));
      }} />
      {hayCita && <button type="button" onClick={() => setCita(!cita)}>{cita ? "Ocultar lo anterior" : "Ver lo anterior"}</button>}
    </div>
  );
}

function Invitacion({ m, entorno, listo }: { m: Abierto; entorno: Entorno; listo: () => void }) {
  const r = m.reunion!;
  const [dia, setDia] = React.useState(r.dia);
  const [hora, setHora] = React.useState(r.hora);
  const [ocupado, setOcupado] = React.useState(false);
  const empresa = entorno.empresas.find((e) => e.id === m.empresa_id);
  const paso = !!r.dia && r.dia < hoy();
  const contestar = async (entra: boolean, siempre = false) => {
    setOcupado(true);
    const x = await responderInvitacion(m.id, { entra, siempre, dia, hora }).catch(() => ({ error: "No hay conexión. Intenta de nuevo." }));
    setOcupado(false);
    if (x.error) return avisar(x.error, "mal");
    avisar(entra ? "Listo: el asistente entra a esa reunión." : "El asistente no entra.");
    listo();
  };
  return (
    <aside className="cor-invita">
      <Bot size={26} aria-hidden="true" />
      <div>
        <b>{r.titulo}</b>
        <span>{r.dia ? `${verDia(r.dia, { weekday: "long", day: "numeric", month: "long" })}, ${r.hora}` : "El correo no dice cuándo es."}{" · "}<a href={r.enlace} target="_blank" rel="noreferrer">Abrir la llamada</a></span>
        {r.estado === "si" ? <p>El asistente va a entrar. <Link href="/admin/calendario">Ver en el calendario</Link></p> : r.estado === "no" ? <p>Le dijiste que no entre.</p> : paso ? <p>Ya pasó.</p> : entorno.puede.reuniones && (
          <>
            <p>El asistente de reuniones no está invitado. ¿Entra a tomar el acta?</p>
            {!r.dia && <span className="cor-invita__cuando"><input type="date" aria-label="Día de la reunión" min={hoy()} value={dia} onChange={(e) => setDia(e.target.value)} className={CAMPO} /><input type="time" aria-label="Hora de la reunión" value={hora} onChange={(e) => setHora(e.target.value)} className={CAMPO} /></span>}
            <span className="cor-invita__botones">
              <button type="button" disabled={ocupado || !dia || !hora} onClick={() => void contestar(true)}>Sí, que entre</button>
              <button type="button" disabled={ocupado} onClick={() => void contestar(false)}>No</button>
              {empresa && <button type="button" disabled={ocupado || !dia || !hora} onClick={() => void contestar(true, true)}>Siempre con {empresa.nombre}</button>}
            </span>
          </>
        )}
      </div>
    </aside>
  );
}

function Ordenar({ m, entorno, crear, alCerrar, listo }: { m: Abierto; entorno: Entorno; crear?: () => void; alCerrar: () => void; listo: () => void }) {
  const [empresa, setEmpresa] = React.useState(String(m.empresa_id ?? ""));
  const [carpeta, setCarpeta] = React.useState(String(m.carpeta_id ?? ""));
  const [siempre, setSiempre] = React.useState(false);
  const [guardando, setGuardando] = React.useState(false);
  const [error, setError] = React.useState("");
  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    const hacer = { ...(empresa && { empresa_id: Number(empresa) }), ...(carpeta && { carpeta_id: Number(carpeta) }) };
    let r = await ordenar([m.id], { empresa_id: Number(empresa) || null, carpeta_id: Number(carpeta) || null }).catch(() => ({ error: "No hay conexión. Intenta de nuevo." }) as { error?: string });
    if (!r.error && siempre && Object.keys(hacer).length) {
      
      r = await guardarRegla(null, { campo: "de", valor: m.otro, hacer, aplicar: true });
    }
    setGuardando(false);
    if (r.error) return setError(r.error);
    avisar("Ordenado.");
    alCerrar();
    listo();
  };
  return (
    <Ventana titulo="Ordenar" detalle={m.otro} ancho="max-w-md" alCerrar={alCerrar}>
      <form onSubmit={(e) => void guardar(e)}>
        <div className="pnl-hoja-cuerpo space-y-4 p-6">
          <Campo rotulo="Empresa"><select value={empresa} onChange={(e) => setEmpresa(e.target.value)} className={CAMPO}><option value="">Ninguna</option>{entorno.empresas.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}</select></Campo>
          {crear && !empresa && <button type="button" onClick={crear} className="flex min-h-11 items-center gap-2 text-sm font-semibold text-primary"><Building2 size={18} /> Crear la empresa</button>}
          <Campo rotulo="Carpeta"><select value={carpeta} onChange={(e) => setCarpeta(e.target.value)} className={CAMPO}><option value="">Ninguna</option>{entorno.cuenta.carpetas.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></Campo>
          <label className="flex min-h-11 items-center gap-2.5 text-sm font-medium"><input type="checkbox" checked={siempre} onChange={(e) => setSiempre(e.target.checked)} className="h-4 w-4" /> Hacer lo mismo con todo lo de esta persona</label>
        </div>
        <PieFormulario guardando={guardando} texto="Guardar" error={error} />
      </form>
    </Ventana>
  );
}
