"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, Archive, CheckCheck, ChevronDown, Clock, FileText, Folder, FolderPlus, HardDrive, Inbox, Layers, Mail, MailOpen, Paperclip, PenLine, RefreshCw, Send, Settings, ShieldAlert, Star, Trash2, X } from "lucide-react";
import { avisar, confirmar, preguntar } from "@voltac/core/dialogos";
import { diaDe, hoy, verInstante } from "@voltac/core/fechas";
import { Buscador, Cargando, Fallo, Ventana } from "@voltac/core/piezas";
import { CARPETAS, type Ajustes, type EnLista, type Firma, type Regla, type Respuesta, type Salida } from "@/lib/bandeja/comun";
import type { cuentas } from "@/lib/bandeja/mensajes";
import { TONOS } from "@voltac/core/gestion/comun";
import { cn } from "@/lib/utils";
import { borrarBorrador, detenerCorreo, guardarCarpeta, leerBorrador, marcar } from "./actions";
import { Lector } from "./Lector";
import { Redactar, type Arranque } from "./Redactar";
import "@voltac/core/panel/gestion.css";
import "@/components/panel/editor.css";
import "./bandeja.css";

export interface Vista {
  ver: string;
  buzon: number;
  empresa: number;
  carpeta: number;
  busca: string;
  sinLeer: boolean;
}
type Cuenta = Awaited<ReturnType<typeof cuentas>>;
interface Datos {
  mensajes: EnLista[];
  hay: boolean;
  salidas: Salida[] | null;
  cuenta: Cuenta;
}
export interface Puede {
  dueno: boolean;
  reuniones: boolean;
  contabilidad: boolean;
  gestion: boolean;
  clientes: boolean;
}
export interface Entorno {
  cuenta: Cuenta;
  herramientas: { firmas: Firma[]; respuestas: Respuesta[]; reglas: Regla[]; ajustes: Ajustes };
  empresas: { id: number; nombre: string; tono: string }[];
  proyectos: { id: number; nombre: string; empresa_id: number | null }[];
  contactos: { correo: string; nombre: string }[];
  puede: Puede;
}

const SITIOS = [
  { ver: "entrada", nombre: "Entrada", icono: Inbox },
  { ver: "destacados", nombre: "Destacados", icono: Star },
  { ver: "enviados", nombre: "Enviados", icono: Send },
  { ver: "borradores", nombre: "Borradores", icono: FileText },
  { ver: "programados", nombre: "Por salir", icono: Clock },
  { ver: "archivo", nombre: "Archivados", icono: Archive },
  { ver: "todo", nombre: "Todos", icono: Layers },
  { ver: "spam", nombre: "Spam", icono: ShieldAlert },
  { ver: "papelera", nombre: "Papelera", icono: Trash2 },
];

/** La hora si es de hoy; si no, el día. */
const cuandoCorto = (en: string) => {
  const dia = diaDe(en);
  if (dia === hoy()) return verInstante(en, { hour: "numeric", minute: "2-digit" });
  return verInstante(en, dia.slice(0, 4) === hoy().slice(0, 4) ? { day: "numeric", month: "short" } : { day: "numeric", month: "numeric", year: "2-digit" });
};

export const inicial = (t: string) => (t.replace(/[^\p{L}\p{N}]/gu, "")[0] ?? "?").toUpperCase();
const COLORES = Object.values(TONOS);
/** El mismo remitente lleva siempre el mismo color; si es de una empresa, el de ella. */
export function colorDe(correo: string, empresa?: { tono: string }) {
  if (empresa) return TONOS[empresa.tono] ?? COLORES[0];
  let n = 0;
  for (const c of correo) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  return COLORES[n % COLORES.length];
}

export function Bandeja({ vista: vistaInicial, abrir, para, inicial: datosIniciales, ...resto }: { vista: Vista; abrir: number | null; para: { para: string; asunto: string } | null; inicial: Datos } & Omit<Entorno, "cuenta">) {
  const [vista, setVista] = React.useState(vistaInicial);
  const [datos, setDatos] = React.useState(datosIniciales);
  const [abierto, setAbierto] = React.useState<number | null>(abrir);
  const [elegidos, setElegidos] = React.useState<number[]>([]);
  const [busca, setBusca] = React.useState(vistaInicial.busca);
  const [cargando, setCargando] = React.useState(vistaInicial.ver === "borradores" || vistaInicial.ver === "programados");
  const [trayendo, setTrayendo] = React.useState(false);
  const [error, setError] = React.useState("");
  const [carpetas, setCarpetas] = React.useState(false);
  const [escribe, setEscribe] = React.useState<Arranque | null>(para ? { modo: "nuevo", ...para } : null);
  const [sale, setSale] = React.useState<{ id: number; hasta: number } | null>(null);
  const entorno: Entorno = { cuenta: datos.cuenta, ...resto };
  const { buzones } = datos.cuenta;
  const pedido = React.useRef(0);

  const pedir = React.useCallback(async (v: Vista, { salta = 0, traer = false, callado = false } = {}) => {
    const turno = ++pedido.current;
    if (!callado) setCargando(true);
    const q = new URLSearchParams({ ver: v.ver, buzon: String(v.buzon || ""), empresa: String(v.empresa || ""), carpeta: String(v.carpeta || ""), busca: v.busca, sinLeer: v.sinLeer ? "1" : "", salta: String(salta || ""), traer: traer ? "1" : "" });
    try {
      const r = await (await fetch(`/api/bandeja/datos?${q}`, { cache: "no-store" })).json();
      if (turno !== pedido.current) return;
      if (!r.success) return void (callado || setError(r.error));
      setError("");
      setDatos((d) => (salta ? { ...r.data, mensajes: [...d.mensajes, ...r.data.mensajes.filter((m: EnLista) => !d.mensajes.some((x) => x.id === m.id))] } : r.data));
    } catch {
      if (turno === pedido.current && !callado) setError("No hay conexión. Revisa el internet e intenta de nuevo.");
    } finally {
      if (turno === pedido.current) setCargando(false);
    }
  }, []);

  const ir = (d: Partial<Vista>) => {
    // Cambiar de sitio limpia lo demás, salvo el buzón que se está mirando.
    const v: Vista = { ver: "entrada", empresa: 0, carpeta: 0, busca: "", sinLeer: false, buzon: vista.buzon, ...d };
    setVista(v);
    setBusca(v.busca);
    setElegidos([]);
    setAbierto(null);
    setCarpetas(false);
    void pedir(v);
    window.scrollTo({ top: 0 });
  };
  const refrescar = React.useCallback(() => void pedir(vista, { callado: true }), [pedir, vista]);

  // Los borradores y lo programado no vienen con la página.
  React.useEffect(() => {
    if (vistaInicial.ver === "borradores" || vistaInicial.ver === "programados") void pedir(vistaInicial);
  }, [pedir, vistaInicial]);

  // Lo nuevo aparece solo. Con más de una página a la vista no se toca: movería lo que se está leyendo.
  React.useEffect(() => {
    const reloj = setInterval(() => {
      if (document.visibilityState === "visible" && datos.mensajes.length <= 50 && !elegidos.length) refrescar();
    }, 30_000);
    return () => clearInterval(reloj);
  }, [refrescar, datos.mensajes.length, elegidos.length]);

  React.useEffect(() => {
    if (busca === vista.busca) return;
    const espera = setTimeout(() => {
      // Una búsqueda mira en todas partes: casi nunca se recuerda en qué carpeta quedó.
      const v = { ...vista, busca, ver: busca && vista.ver === "entrada" ? "todo" : vista.ver };
      setVista(v);
      void pedir(v);
    }, 350);
    return () => clearTimeout(espera);
  }, [busca, vista, pedir]);

  const mover = async (ids: number[], que: Parameters<typeof marcar>[1], dicho: string) => {
    const antes = datos;
    setElegidos([]);
    setDatos((d) => ({ ...d, mensajes: que.carpeta ? d.mensajes.filter((m) => !ids.includes(m.id)) : d.mensajes.map((m) => (ids.includes(m.id) ? { ...m, ...(que.leido !== undefined && { leido: Number(que.leido), sinLeer: que.leido ? 0 : 1 }), ...(que.destacado !== undefined && { destacado: Number(que.destacado) }) } : m)) }));
    if (que.carpeta && abierto && ids.includes(abierto)) setAbierto(null);
    const r = await marcar(ids, que).catch(() => ({ error: "No hay conexión. No cambió nada." }));
    if (r.error) {
      setDatos(antes);
      return avisar(r.error, "mal");
    }
    if (dicho) avisar(dicho);
    refrescar();
  };

  const enviado = (id: number, programado: boolean) => {
    setEscribe(null);
    if (programado) avisar("Quedó programado. Está en «Por salir» y en el calendario.");
    else setSale({ id, hasta: Date.now() + resto.herramientas.ajustes.deshacer * 1000 });
    refrescar();
  };

  const actual = vista.empresa ? datos.cuenta.empresas.find((e) => e.id === vista.empresa)?.nombre : vista.carpeta ? datos.cuenta.carpetas.find((c) => c.id === vista.carpeta)?.nombre : vista.busca ? "Resultados" : SITIOS.find((s) => s.ver === vista.ver)?.nombre;
  const mensajes = datos.mensajes;

  if (!buzones.length) return <SinBuzones dueno={resto.puede.dueno} />;

  const navegacion = <Carpetas cuenta={datos.cuenta} vista={vista} ir={ir} alCrear={refrescar} />;

  return (
    <div className="cor">
      <div className="pnl-cartel cor-cartel">
        <h1 className="text-3xl font-black tracking-tight text-secondary">Correo</h1>
        <div className="cor-cartel__acciones">
          <Buscador valor={busca} alCambiar={setBusca} pista="Buscar en todos los correos" />
          <button type="button" onClick={() => setEscribe({ modo: "nuevo" })} className="inline-flex h-11 shrink-0 items-center gap-2 rounded-lg bg-primary px-6 text-sm font-semibold text-white"><PenLine size={18} /> Escribir</button>
        </div>
      </div>

      {buzones.filter((b) => b.problema).map((b) => <Fallo key={b.id} texto={`${b.direccion}: ${b.problema}`} />)}

      <div className="cor-marco" data-abierto={abierto ? "" : undefined} data-densidad={resto.herramientas.ajustes.densidad}>
        <aside className="cor-lado">{navegacion}</aside>

        <section className="cor-lista" aria-label={actual}>
          <header>
            <button type="button" className="cor-donde" onClick={() => setCarpetas(true)}><b>{actual}</b><ChevronDown size={18} aria-hidden="true" /></button>
            <h2>{actual}</h2>
            <span className="cor-lista__botones">
              {!datos.salidas && <button type="button" aria-pressed={vista.sinLeer} onClick={() => { const v = { ...vista, sinLeer: !vista.sinLeer }; setVista(v); void pedir(v); }}>Sin leer</button>}
              <button type="button" aria-label="Traer lo nuevo" title="Traer lo nuevo" disabled={trayendo} onClick={async () => { setTrayendo(true); await pedir(vista, { traer: true, callado: true }); setTrayendo(false); }}><RefreshCw size={18} className={cn(trayendo && "animate-spin")} /></button>
              <Link href="/admin/bandeja/ajustes" aria-label="Ajustes del correo" title="Ajustes del correo"><Settings size={18} /></Link>
            </span>
          </header>

          {elegidos.length > 0 && (
            <div className="cor-elegidos" role="toolbar" aria-label="Con los elegidos">
              <button type="button" aria-label="Quitar la selección" onClick={() => setElegidos([])}><X size={18} /></button>
              <b>{elegidos.length}</b>
              <button type="button" onClick={() => void mover(elegidos, { leido: true }, "")} aria-label="Marcar como leídos" title="Marcar como leídos"><MailOpen size={18} /></button>
              <button type="button" onClick={() => void mover(elegidos, { leido: false }, "")} aria-label="Marcar como no leídos" title="Marcar como no leídos"><Mail size={18} /></button>
              {vista.ver !== "archivo" && <button type="button" onClick={() => void mover(elegidos, { carpeta: "archivo" }, "Archivados.")} aria-label="Archivar" title="Archivar"><Archive size={18} /></button>}
              <button type="button" onClick={() => void mover(elegidos, { carpeta: "papelera" }, "Están en la papelera.")} aria-label="A la papelera" title="A la papelera"><Trash2 size={18} /></button>
              <button type="button" className="ml-auto" onClick={() => setElegidos(mensajes.map((m) => m.id))} aria-label="Elegir todos" title="Elegir todos"><CheckCheck size={18} /></button>
            </div>
          )}

          {error ? <div className="p-4"><Fallo texto={error} reintentar={() => void pedir(vista)} /></div> : cargando ? <Cargando /> : datos.salidas ? (
            <Salidas salidas={datos.salidas} abrir={(s) => setEscribe({ modo: s.modo, salida: s })} refrescar={refrescar} />
          ) : mensajes.length === 0 ? (
            <Vacio vista={vista} />
          ) : (
            <ul>
              {mensajes.map((m) => (
                <Linea key={m.id} m={m} entorno={entorno} enviados={vista.ver === "enviados"} abierto={abierto === m.id} elegido={elegidos.includes(m.id)} elegir={() => setElegidos((e) => (e.includes(m.id) ? e.filter((x) => x !== m.id) : [...e, m.id]))} abrir={() => setAbierto(m.id)} destacar={() => void mover([m.id], { destacado: !m.destacado }, "")} />
              ))}
              {datos.hay && <li className="cor-mas"><button type="button" onClick={() => void pedir(vista, { salta: mensajes.length, callado: true })}>Ver más antiguos</button></li>}
            </ul>
          )}
        </section>

        <section className="cor-lector" aria-label="Correo abierto">
          {abierto ? (
            <Lector
              key={abierto}
              id={abierto}
              entorno={entorno}
              volver={() => setAbierto(null)}
              escribir={setEscribe}
              mover={(que, dicho) => void mover([abierto], que, dicho)}
              alLeer={() => setDatos((d) => ({ ...d, mensajes: d.mensajes.map((m) => (m.id === abierto ? { ...m, leido: 1, sinLeer: 0 } : m)) }))}
              refrescar={refrescar}
            />
          ) : (
            <div className="cor-nada"><Mail size={34} strokeWidth={1.4} aria-hidden="true" /><p>Elige un correo para leerlo aquí.</p></div>
          )}
        </section>
      </div>

      {!abierto && <button type="button" className="cor-redondo" aria-label="Escribir un correo" onClick={() => setEscribe({ modo: "nuevo" })}><PenLine size={22} /></button>}

      {carpetas && <Ventana titulo="Carpetas" ancho="max-w-md" alCerrar={() => setCarpetas(false)}><div className="pnl-hoja-cuerpo cor-lado cor-lado--hoja">{navegacion}</div></Ventana>}
      {escribe && <Redactar arranque={escribe} entorno={entorno} buzon={vista.buzon} alCerrar={() => { setEscribe(null); refrescar(); }} alEnviar={enviado} />}
      {sale && <Deshacer key={sale.id} {...sale} alTerminar={() => { setSale(null); refrescar(); }} alVolver={(s) => { setSale(null); setEscribe({ modo: s.modo, salida: s }); }} />}
    </div>
  );
}

function SinBuzones({ dueno }: { dueno: boolean }) {
  return (
    <div className="space-y-6">
      <div className="pnl-cartel"><h1 className="text-3xl font-black tracking-tight text-secondary">Correo</h1><p className="text-secondary/60">Todos los correos de la empresa, sin salir del panel.</p></div>
      <div className="ges-vacio">
        <h2>{dueno ? "Conecta el primer buzón" : "Todavía no tienes un buzón"}</h2>
        <p>{dueno ? "Zoho pide un permiso por cada dirección. Son tres datos y se hace una sola vez." : "Quien administra la cuenta te da acceso en Correo › Ajustes."}</p>
        {dueno && <Link href="/admin/bandeja/ajustes" className="mt-5 inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-6 text-sm font-semibold text-white">Conectar un buzón</Link>}
      </div>
    </div>
  );
}

function Carpetas({ cuenta, vista, ir, alCrear }: { cuenta: Cuenta; vista: Vista; ir: (v: Partial<Vista>) => void; alCrear: () => void }) {
  const suelta = !vista.empresa && !vista.carpeta && !vista.busca;
  const numeros: Record<string, number> = { entrada: vista.buzon ? (cuenta.sinLeer[vista.buzon] ?? 0) : Object.values(cuenta.sinLeer).reduce((a, b) => a + b, 0), borradores: cuenta.borradores, programados: cuenta.fila + cuenta.fallos };
  const nueva = async () => {
    const nombre = await preguntar({ titulo: "Nueva carpeta", texto: "Sirve para reunir correos de varias empresas: impuestos, proveedores, convocatorias.", aceptar: "Crear carpeta", campo: { etiqueta: "Nombre" } });
    if (!nombre) return;
    const r = await guardarCarpeta(null, nombre, COLORES_CLAVE[cuenta.carpetas.length % COLORES_CLAVE.length]);
    if (r.error) return avisar(r.error, "mal");
    alCrear();
  };
  return (
    <nav aria-label="Carpetas del correo">
      {cuenta.buzones.length > 1 && (
        <div className="cor-buzones">
          <button type="button" aria-pressed={!vista.buzon} onClick={() => ir({ ver: vista.ver, buzon: 0 })}>Todos los buzones</button>
          {cuenta.buzones.map((b) => (
            <button key={b.id} type="button" aria-pressed={vista.buzon === b.id} onClick={() => ir({ ver: vista.ver, buzon: b.id })}>
              <i style={{ background: (TONOS[b.tono] ?? TONOS.azul).fondo }} aria-hidden="true" /><span>{b.direccion}</span>{(cuenta.sinLeer[b.id] ?? 0) > 0 && <b>{cuenta.sinLeer[b.id]}</b>}
            </button>
          ))}
        </div>
      )}
      <ul>
        {SITIOS.map(({ ver, nombre, icono: Icono }) => (
          <li key={ver}>
            <button type="button" aria-current={suelta && vista.ver === ver ? "page" : undefined} onClick={() => ir({ ver })}>
              <Icono size={18} aria-hidden="true" /><span>{nombre}</span>
              {ver === "programados" && cuenta.fallos > 0 ? <b className="cor-alerta" title="Hay correos que no salieron">{numeros[ver]}</b> : numeros[ver] > 0 && <b>{numeros[ver]}</b>}
            </button>
          </li>
        ))}
      </ul>
      <h3>Empresas</h3>
      <ul>
        {cuenta.empresas.map((e) => (
          <li key={e.id}><button type="button" aria-current={vista.empresa === e.id ? "page" : undefined} onClick={() => ir({ empresa: e.id })}><i style={{ background: (TONOS[e.tono] ?? TONOS.azul).fondo }} aria-hidden="true" /><span>{e.nombre}</span>{e.sinLeer > 0 && <b>{e.sinLeer}</b>}</button></li>
        ))}
        {!cuenta.empresas.length && <li className="cor-pista">Al crear un cliente nace su carpeta y sus correos llegan ahí solos.</li>}
      </ul>
      <h3>Carpetas</h3>
      <ul>
        {cuenta.carpetas.map((c) => (
          <li key={c.id}><button type="button" aria-current={vista.carpeta === c.id ? "page" : undefined} onClick={() => ir({ carpeta: c.id })}><Folder size={18} fill={(TONOS[c.tono] ?? TONOS.azul).fondo} aria-hidden="true" /><span>{c.nombre}</span></button></li>
        ))}
        <li><button type="button" onClick={() => void nueva()}><FolderPlus size={18} aria-hidden="true" /><span>Nueva carpeta</span></button></li>
      </ul>
    </nav>
  );
}
const COLORES_CLAVE = Object.keys(TONOS);

function Linea({ m, entorno, enviados, abierto, elegido, elegir, abrir, destacar }: { m: EnLista; entorno: Entorno; enviados: boolean; abierto: boolean; elegido: boolean; elegir: () => void; abrir: () => void; destacar: () => void }) {
  const empresa = entorno.empresas.find((e) => e.id === m.empresa_id);
  const propia = entorno.cuenta.carpetas.find((c) => c.id === m.carpeta_id);
  const mio = m.carpeta === "enviados";
  const conocido = entorno.contactos.find((c) => c.correo === m.otro)?.nombre;
  const quien = mio ? conocido || m.otro : m.de_nombre || conocido || m.de;
  const color = colorDe(m.otro, empresa);
  return (
    <li data-abierto={abierto ? "" : undefined} data-nuevo={m.sinLeer ? "" : undefined}>
      <button type="button" className="cor-inicial" aria-pressed={elegido} aria-label={`${elegido ? "Quitar" : "Elegir"} el correo de ${quien}`} onClick={elegir} style={elegido ? undefined : { background: color.fondo, color: color.tinta }}>{elegido ? <CheckCheck size={18} /> : inicial(quien)}</button>
      <button type="button" className="cor-linea" onClick={abrir}>
        <span className="cor-linea__quien"><b>{mio && !enviados ? `Para ${quien}` : quien}</b>{m.cuantos > 1 && <small>{m.cuantos}</small>}</span>
        <time>{cuandoCorto(m.en)}</time>
        <span className="cor-linea__asunto">{m.asunto || "Sin asunto"}</span>
        <span className="cor-linea__resumen">{m.resumen}</span>
        {(empresa || propia || !!m.adjuntos || !!m.guardado || entorno.cuenta.buzones.length > 1) && (
          <span className="cor-linea__pie">
            {empresa && <i style={{ background: TONOS[empresa.tono]?.fondo, color: TONOS[empresa.tono]?.tinta }}>{empresa.nombre}</i>}
            {propia && <i style={{ background: TONOS[propia.tono]?.fondo, color: TONOS[propia.tono]?.tinta }}>{propia.nombre}</i>}
            {!!m.adjuntos && <em><Paperclip size={14} aria-hidden="true" /> Archivos</em>}
            {!!m.guardado && <em title="Ya no ocupa espacio en Zoho"><HardDrive size={14} aria-hidden="true" /> En el servidor</em>}
            {entorno.cuenta.buzones.length > 1 && <em>{entorno.cuenta.buzones.find((b) => b.id === m.buzon_id)?.direccion.split("@")[0]}@</em>}
          </span>
        )}
      </button>
      <button type="button" className="cor-estrella" aria-pressed={!!m.destacado} aria-label={m.destacado ? "Quitar destacado" : "Destacar"} onClick={destacar}><Star size={18} fill={m.destacado ? "currentColor" : "none"} /></button>
    </li>
  );
}

function Vacio({ vista }: { vista: Vista }) {
  const texto = vista.busca ? `Nada coincide con «${vista.busca}».` : vista.sinLeer ? "No queda nada sin leer." : vista.empresa ? "Todavía no hay correos con esta empresa." : vista.carpeta ? "Mueve correos aquí desde el botón «Ordenar», o crea una regla en Ajustes." : `No hay nada en ${CARPETAS[vista.ver as keyof typeof CARPETAS] ?? SITIOS.find((s) => s.ver === vista.ver)?.nombre ?? "esta carpeta"}.`;
  return <div className="cor-nada"><MailOpen size={34} strokeWidth={1.4} aria-hidden="true" /><p>{texto}</p></div>;
}

function Salidas({ salidas, abrir, refrescar }: { salidas: Salida[]; abrir: (s: Salida) => void; refrescar: () => void }) {
  if (!salidas.length) return <div className="cor-nada"><MailOpen size={34} strokeWidth={1.4} aria-hidden="true" /><p>No hay nada por aquí.</p></div>;
  const quitar = async (s: Salida) => {
    if (!(await confirmar({ titulo: "¿Borrar este borrador?", texto: s.asunto || "Sin asunto", aceptar: "Borrar", peligro: true }))) return;
    const r = await borrarBorrador(s.id);
    if (r.error) avisar(r.error, "mal");
    refrescar();
  };
  return (
    <ul>
      {salidas.map((s) => (
        <li key={s.id}>
          <span className="cor-inicial" style={{ background: s.estado === "error" ? "#c70f41" : "#dfe5e1", color: s.estado === "error" ? "#fff" : "#17181f" }}>{s.estado === "error" ? <AlertTriangle size={18} /> : s.estado === "borrador" ? <PenLine size={17} /> : <Clock size={18} />}</span>
          <button type="button" className="cor-linea" disabled={s.estado === "enviando"} onClick={async () => {
            // Para cambiar uno programado hay que sacarlo de la fila, o saldría mientras se edita.
            if (s.estado === "cola") {
              const r = await detenerCorreo(s.id);
              if (r.error) { avisar(r.error, "mal"); return refrescar(); }
            }
            abrir(s);
          }}>
            <span className="cor-linea__quien"><b>{s.para || "Sin destinatario"}</b></span>
            <time>{cuandoCorto(s.sale_en ?? s.actualizado_en)}</time>
            <span className="cor-linea__asunto">{s.asunto || "Sin asunto"}</span>
            <span className="cor-linea__resumen">{s.estado === "error" ? s.error : s.estado === "enviando" ? "Saliendo…" : s.estado === "cola" ? `Sale el ${verInstante(s.sale_en!, { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" })}` : s.origen === "asistente" ? "Lo preparó el asistente" : s.cuerpo.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").slice(0, 120)}</span>
          </button>
          {(s.estado === "borrador" || s.estado === "error") && <button type="button" className="cor-estrella" aria-label="Borrar el borrador" onClick={() => void quitar(s)}><Trash2 size={18} /></button>}
        </li>
      ))}
    </ul>
  );
}

/** Unos segundos para arrepentirse. Mientras tanto el correo no ha salido. */
function Deshacer({ id, hasta, alTerminar, alVolver }: { id: number; hasta: number; alTerminar: () => void; alVolver: (s: Salida) => void }) {
  const [queda, setQueda] = React.useState(() => Math.max(0, Math.ceil((hasta - Date.now()) / 1000)));
  const fin = React.useRef(alTerminar);
  React.useEffect(() => { fin.current = alTerminar; });
  React.useEffect(() => {
    const reloj = setInterval(() => {
      const q = Math.ceil((hasta - Date.now()) / 1000);
      setQueda(Math.max(0, q));
      // Tres segundos más: es lo que tarda en salir de verdad.
      if (q <= -4) fin.current();
    }, 500);
    return () => clearInterval(reloj);
  }, [hasta]);
  const volver = async () => {
    const r = await detenerCorreo(id);
    if (r.error) { avisar(r.error, "mal"); return alTerminar(); }
    const s = await leerBorrador(id);
    if (s) alVolver(s);
  };
  return (
    <div className="cor-deshacer" role="status">
      <span>{queda > 0 ? `Sale en ${queda} s` : "Saliendo…"}</span>
      {queda > 0 && <><button type="button" onClick={() => void volver()}>Deshacer</button><button type="button" onClick={alTerminar} aria-label="Cerrar"><X size={18} /></button></>}
    </div>
  );
}
