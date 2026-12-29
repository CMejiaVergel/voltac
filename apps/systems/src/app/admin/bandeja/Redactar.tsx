"use client";

import * as React from "react";
import { CalendarClock, Loader2, Paperclip, Receipt, Send, Trash2, X } from "lucide-react";
import { avisar, confirmar } from "@voltac/core/dialogos";
import { hoy, sumarDias, verDia } from "@voltac/core/fechas";
import { CAMPO, Campo, Cargando, Fallo, Ventana } from "@voltac/core/piezas";
import { DISENOS, direcciones, pesoCorto, type Abierto, type Archivo, type Diseno, type Salida } from "@/lib/bandeja/comun";
import { cn } from "@/lib/utils";
import { borrarBorrador, enviarCorreo, guardarBorrador } from "./actions";
import type { Entorno } from "./client";
import { Editor } from "./Editor";

export type Arranque = { modo: Salida["modo"]; de?: Abierto; para?: string; asunto?: string; salida?: Salida };

const conRe = (asunto: string, p: "Re" | "RV") => `${p}: ${asunto.replace(/^((re|fwd?|rv)\s*:\s*)+/i, "")}`;
const RECORDAR = [[0, "No recordar"], [2, "Si no responde en 2 días"], [4, "Si no responde en 4 días"], [7, "Si no responde en una semana"], [15, "Si no responde en 15 días"]] as const;

function arrancar({ modo, de: m, para = "", asunto = "", salida: s }: Arranque, entorno: Entorno, visto: number) {
  const { buzones } = entorno.cuenta;
  const buzon = buzones.find((b) => b.id === (s?.buzon_id ?? m?.buzon_id ?? visto)) ?? buzones[0];
  if (s) return { buzon_id: s.buzon_id, de: s.de || buzon.direccion, para: s.para, cc: s.cc, cco: s.cco, asunto: s.asunto, cuerpo: s.cuerpo, diseno: s.diseno, boton: s.boton, enlace: s.enlace, firma_id: s.firma_id, adjuntos: s.adjuntos, recordar: s.recordar, mensaje_id: s.mensaje_id, modo: s.modo };
  const propias = buzon.remitentes.map((r) => r.correo);
  const quienes = m ? direcciones(`${m.para},${m.cc}`) : [];
  // Si escribieron a un alias, se contesta desde ese mismo alias.
  const de = quienes.find((d) => propias.includes(d.correo))?.correo ?? buzon.direccion;
  const a = !m ? para : modo === "reenviar" ? "" : m.carpeta === "enviados" ? m.para : m.de_nombre ? `${m.de_nombre.replace(/[,;<>"]/g, "")} <${m.de}>` : m.de;
  const cc = modo === "todos" ? quienes.filter((d) => !propias.includes(d.correo) && d.correo !== buzon.direccion && d.correo !== m!.de).map((d) => (d.nombre ? `${d.nombre.replace(/[,;<>"]/g, "")} <${d.correo}>` : d.correo)).join(", ") : "";
  return { buzon_id: buzon.id, de, para: a, cc, cco: "", asunto: m ? conRe(m.asunto, modo === "reenviar" ? "RV" : "Re") : asunto, cuerpo: "", diseno: (m ? "sencillo" : entorno.herramientas.ajustes.diseno) as Diseno, boton: "", enlace: "", firma_id: buzon.firma_id, adjuntos: [] as Archivo[], recordar: 0, mensaje_id: m?.id ?? null, modo };
}

export function Redactar({ arranque, entorno, buzon, alCerrar, alEnviar }: { arranque: Arranque; entorno: Entorno; buzon: number; alCerrar: () => void; alEnviar: (id: number, programado: boolean) => void }) {
  const [inicio] = React.useState(() => arrancar(arranque, entorno, buzon));
  const [f, setF] = React.useState(inicio);
  const [copias, setCopias] = React.useState(!!inicio.cc || !!inicio.cco);
  const [programa, setPrograma] = React.useState<{ dia: string; hora: string } | null>(null);
  const [delPanel, setDelPanel] = React.useState(false);
  const [subiendo, setSubiendo] = React.useState(0);
  const [enviando, setEnviando] = React.useState(false);
  const [error, setError] = React.useState("");
  const [guardado, setGuardado] = React.useState(arranque.salida ? "Borrador guardado" : "");
  const id = React.useRef<number | null>(arranque.salida?.id ?? null);
  const cola = React.useRef<Promise<unknown>>(Promise.resolve());
  const alzado = React.useRef(JSON.stringify(inicio));
  const entrada = React.useRef<HTMLInputElement>(null);
  const { buzones } = entorno.cuenta;
  const { firmas, respuestas, ajustes } = entorno.herramientas;
  const pon = (d: Partial<typeof f>) => setF((x) => ({ ...x, ...d }));

  /** Uno tras otro: dos guardados a la vez crearían dos borradores. */
  const guardar = React.useCallback((d: typeof f) => {
    const tarea = cola.current.then(async () => {
      const texto = JSON.stringify(d);
      if (texto === alzado.current && id.current) return {};
      const r = await guardarBorrador(id.current, d).catch(() => ({ error: "No hay conexión. El borrador no se guardó.", id: undefined }));
      if (r.id) {
        id.current = r.id;
        alzado.current = texto;
      }
      return r;
    });
    cola.current = tarea;
    return tarea;
  }, []);

  React.useEffect(() => {
    if (enviando || JSON.stringify(f) === alzado.current) return;
    const espera = setTimeout(async () => {
      const r = await guardar(f);
      setGuardado(r.error ?? "Borrador guardado");
    }, 1500);
    return () => clearTimeout(espera);
  }, [f, guardar, enviando]);

  const cerrar = async () => {
    if (JSON.stringify(f) !== alzado.current) {
      const r = await guardar(f);
      if (r.error && !(await confirmar({ titulo: "¿Cerrar sin guardar?", texto: r.error, aceptar: "Cerrar sin guardar", peligro: true }))) return;
    }
    if (id.current && JSON.stringify(f) !== JSON.stringify(inicio)) avisar("Quedó en Borradores.");
    alCerrar();
  };
  const botar = async () => {
    if (JSON.stringify(f) !== JSON.stringify(inicio) && !(await confirmar({ titulo: "¿Borrar lo que escribiste?", texto: "No queda en Borradores.", aceptar: "Borrar", peligro: true }))) return;
    await cola.current;
    if (id.current) await borrarBorrador(id.current);
    alCerrar();
  };
  const enviar = async () => {
    if (enviando || subiendo) return;
    setError("");
    const cuando = programa ? `${programa.dia}T${programa.hora}` : "";
    if (/adjunt/i.test(f.cuerpo.replace(/<[^>]*>/g, " ")) && !f.adjuntos.length && f.modo !== "reenviar" && !(await confirmar({ titulo: "¿Enviar sin archivos?", texto: "En el texto hablas de algo adjunto y no hay ninguno.", aceptar: "Enviar así" }))) return;
    if (!f.asunto.trim() && !(await confirmar({ titulo: "¿Enviar sin asunto?", texto: "Un correo sin asunto llega con más frecuencia a spam.", aceptar: "Enviar así" }))) return;
    setEnviando(true);
    let r: { error?: string; id?: number } = await guardar(f);
    if (!r.error) r = await enviarCorreo(id.current!, cuando).catch(() => ({ error: "No hay conexión. El correo no salió." }));
    setEnviando(false);
    if (r.error) return setError(r.error);
    alEnviar(id.current!, !!cuando);
  };
  const subir = async (archivos: Iterable<File>) => {
    for (const archivo of archivos) {
      setSubiendo((n) => n + 1);
      try {
        const datos = new FormData();
        datos.append("archivo", archivo);
        const r = await (await fetch("/api/bandeja/subir", { method: "POST", body: datos })).json();
        if (r.success) setF((x) => ({ ...x, adjuntos: [...x.adjuntos, r.data] }));
        else setError(r.error);
      } catch {
        setError(`No se pudo subir «${archivo.name}».`);
      }
      setSubiendo((n) => n - 1);
    }
  };

  const salientes = buzones.flatMap((b) => (b.remitentes.length ? b.remitentes : [{ correo: b.direccion, nombre: "" }]).map((r) => ({ ...r, buzon: b })));
  const firma = firmas.find((x) => x.id === f.firma_id);
  const titulo = { nuevo: "Nuevo correo", responder: "Responder", todos: "Responder a todos", reenviar: "Reenviar" }[f.modo];

  return (
    <Ventana titulo={titulo} detalle={guardado} ancho="max-w-3xl" alCerrar={() => void cerrar()}>
      <form className="cor-redactar" onSubmit={(e) => { e.preventDefault(); void enviar(); }} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void subir(e.dataTransfer.files); }} onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void enviar(); } }}>
        <div className="pnl-hoja-cuerpo space-y-4 p-6">
          {salientes.length > 1 && (
            <Campo rotulo="De">
              <select value={`${f.buzon_id}|${f.de}`} disabled={f.modo !== "nuevo" && buzones.length === 1 && salientes.length === 1} onChange={(e) => {
                const [b, de] = e.target.value.split("|");
                const otro = buzones.find((x) => x.id === Number(b))!;
                pon({ buzon_id: otro.id, de, ...(otro.id !== f.buzon_id && { firma_id: otro.firma_id }) });
              }} className={CAMPO}>
                {salientes.filter((s) => f.modo === "nuevo" || s.buzon.id === f.buzon_id).map((s) => <option key={`${s.buzon.id}|${s.correo}`} value={`${s.buzon.id}|${s.correo}`}>{s.correo}</option>)}
              </select>
            </Campo>
          )}
          <div className="relative">
            <Quienes rotulo="Para" valor={f.para} alCambiar={(para) => pon({ para })} contactos={entorno.contactos} foco={!inicio.para} />
            {!copias && <button type="button" className="cor-copias" onClick={() => setCopias(true)}>Con copia</button>}
          </div>
          {copias && <div className="grid gap-4 sm:grid-cols-2"><Quienes rotulo="Copia" valor={f.cc} alCambiar={(cc) => pon({ cc })} contactos={entorno.contactos} /><Quienes rotulo="Copia oculta" valor={f.cco} alCambiar={(cco) => pon({ cco })} contactos={entorno.contactos} /></div>}
          <Campo rotulo="Asunto"><input value={f.asunto} onChange={(e) => pon({ asunto: e.target.value })} className={CAMPO} /></Campo>

          <Editor valor={f.cuerpo} alCambiar={(cuerpo) => pon({ cuerpo })} letra={ajustes.letra} foco={!!inicio.para} />

          {f.adjuntos.length + subiendo > 0 && (
            <ul className="cor-archivos">
              {f.adjuntos.map((a) => <li key={a.ref}><span className="cor-archivo"><Paperclip size={18} aria-hidden="true" /><span><b>{a.nombre}</b><small>{pesoCorto(a.peso)}</small></span></span><button type="button" aria-label={`Quitar ${a.nombre}`} onClick={() => pon({ adjuntos: f.adjuntos.filter((x) => x.ref !== a.ref) })}><X size={18} /></button></li>)}
              {subiendo > 0 && <li><span className="cor-archivo"><Loader2 size={18} className="animate-spin" /> Subiendo…</span></li>}
            </ul>
          )}

          <div className="cor-opciones">
            <button type="button" onClick={() => entrada.current?.click()}><Paperclip size={18} /> Adjuntar</button>
            {entorno.puede.contabilidad && <button type="button" onClick={() => setDelPanel(true)}><Receipt size={18} /> Cotización o factura</button>}
            <input ref={entrada} type="file" multiple hidden onChange={(e) => { void subir([...(e.target.files ?? [])]); e.target.value = ""; }} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Campo rotulo="Diseño"><select value={f.diseno} onChange={(e) => pon({ diseno: e.target.value as Diseno })} className={CAMPO}>{Object.entries(DISENOS).map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></Campo>
            <Campo rotulo="Firma"><select value={f.firma_id ?? ""} onChange={(e) => pon({ firma_id: Number(e.target.value) || null })} className={CAMPO}><option value="">Sin firma</option>{firmas.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select></Campo>
            {f.diseno === "boton" && <><Campo rotulo="Texto del botón"><input value={f.boton} onChange={(e) => pon({ boton: e.target.value })} placeholder="Ver la propuesta" className={CAMPO} /></Campo><Campo rotulo="A dónde lleva"><input type="url" value={f.enlace} onChange={(e) => pon({ enlace: e.target.value })} placeholder="https://" className={CAMPO} /></Campo></>}
            {respuestas.length > 0 && <Campo rotulo="Respuesta guardada"><select value="" onChange={(e) => { const r = respuestas.find((x) => x.id === Number(e.target.value)); if (r) pon({ cuerpo: f.cuerpo.replace(/^(<p><br><\/p>|<br>)$/, "") + r.cuerpo, ...(!f.asunto && r.asunto && { asunto: r.asunto }) }); }} className={CAMPO}><option value="">Poner una…</option>{respuestas.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}</select></Campo>}
            <Campo rotulo="Recordarme"><select value={f.recordar} onChange={(e) => pon({ recordar: Number(e.target.value) })} className={CAMPO}>{RECORDAR.map(([n, t]) => <option key={n} value={n}>{t}</option>)}</select></Campo>
          </div>
          {firma && <p className="text-sm text-muted-foreground">Al final va la firma de {firma.datos.nombre || firma.nombre}{f.modo !== "nuevo" && " y después el correo anterior"}.</p>}

          {programa && (
            <div className="cor-programa">
              <Campo rotulo="Día"><input type="date" min={hoy()} value={programa.dia} onChange={(e) => setPrograma({ ...programa, dia: e.target.value })} className={CAMPO} /></Campo>
              <Campo rotulo="Hora"><input type="time" value={programa.hora} onChange={(e) => setPrograma({ ...programa, hora: e.target.value })} className={CAMPO} /></Campo>
              <button type="button" onClick={() => setPrograma(null)}>Mejor ahora</button>
            </div>
          )}
          {error && <Fallo texto={error} />}
        </div>
        <div className="pnl-hoja-pie cor-pie">
          <button type="button" aria-label="Borrar el correo" title="Borrar" onClick={() => void botar()}><Trash2 size={19} /></button>
          {!programa && <button type="button" onClick={() => setPrograma({ dia: sumarDias(hoy(), 1), hora: "08:00" })}><CalendarClock size={19} /> Programar</button>}
          <button type="submit" disabled={enviando || subiendo > 0} className="cor-pie__enviar">{enviando ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />} {programa ? `Programar para el ${programa.dia ? verDia(programa.dia, { day: "numeric", month: "short" }) : "…"}` : "Enviar"}</button>
        </div>
      </form>
      {delPanel && <DelPanel alCerrar={() => setDelPanel(false)} alElegir={(archivo) => { setDelPanel(false); void subir([archivo]); }} />}
    </Ventana>
  );
}

function Quienes({ rotulo, valor, alCambiar, contactos, foco }: { rotulo: string; valor: string; alCambiar: (v: string) => void; contactos: Entorno["contactos"]; foco?: boolean }) {
  const [abierto, setAbierto] = React.useState(false);
  const [marcado, setMarcado] = React.useState(0);
  const corte = Math.max(valor.lastIndexOf(","), valor.lastIndexOf(";")) + 1;
  const busca = valor.slice(corte).trim().toLowerCase();
  const sugeridos = abierto && busca.length > 0 ? contactos.filter((c) => `${c.nombre} ${c.correo}`.toLowerCase().includes(busca) && c.correo !== busca).slice(0, 6) : [];
  const elegir = (c: Entorno["contactos"][number]) => {
    alCambiar(`${valor.slice(0, corte)}${corte ? " " : ""}${c.nombre ? `${c.nombre.replace(/[,;<>"]/g, "")} <${c.correo}>` : c.correo}, `);
    setMarcado(0);
  };
  return (
    <div className="cor-quienes">
      <Campo rotulo={rotulo}>
        <input value={valor} autoFocus={foco} inputMode="email" autoCapitalize="none" autoComplete="off" spellCheck={false} role="combobox" aria-expanded={sugeridos.length > 0} aria-controls={`sug-${rotulo}`} onChange={(e) => { alCambiar(e.target.value); setAbierto(true); setMarcado(0); }} onBlur={() => setTimeout(() => setAbierto(false), 150)} onKeyDown={(e) => {
          if (!sugeridos.length || e.ctrlKey || e.metaKey) return;
          if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setMarcado((marcado + (e.key === "ArrowDown" ? 1 : sugeridos.length - 1)) % sugeridos.length); }
          if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); elegir(sugeridos[marcado]); }
        }} className={CAMPO} />
      </Campo>
      {sugeridos.length > 0 && <ul id={`sug-${rotulo}`} role="listbox">{sugeridos.map((c, i) => <li key={c.correo} role="option" aria-selected={i === marcado} onMouseDown={(e) => { e.preventDefault(); elegir(c); }}><b>{c.nombre || c.correo}</b>{c.nombre && <span>{c.correo}</span>}</li>)}</ul>}
    </div>
  );
}

interface Documento { id: number; number: string; client_name?: string; third_party_name?: string; total: number; currency?: string; status: string; type?: string }
/** El PDF que arma Contabilidad, adjunto sin tener que descargarlo antes. */
function DelPanel({ alCerrar, alElegir }: { alCerrar: () => void; alElegir: (f: File) => void }) {
  const [clase, setClase] = React.useState<"quotes" | "invoices">("quotes");
  const [lista, setLista] = React.useState<Documento[] | null>(null);
  const [error, setError] = React.useState("");
  const [toma, setToma] = React.useState(0);
  React.useEffect(() => {
    let vivo = true;
    fetch(`/api/accounting/${clase}`).then((r) => r.json()).then((r) => {
      if (!vivo) return;
      const filas = Array.isArray(r) ? r : (r.data ?? r.items ?? []);
      setLista(clase === "invoices" ? filas.filter((d: Documento) => d.type === "emitted") : filas);
      if (r.success === false) setError(r.error);
    }).catch(() => vivo && setError("No se pudo cargar la lista."));
    return () => { vivo = false; };
  }, [clase]);
  const tomar = async (d: Documento) => {
    setToma(d.id);
    try {
      const r = await fetch(`/api/accounting/${clase}/${d.id}/pdf`);
      if (!r.ok) throw new Error();
      alElegir(new File([await r.blob()], `${d.number}.pdf`, { type: "application/pdf" }));
    } catch {
      setError("No se pudo armar el PDF. Intenta de nuevo.");
      setToma(0);
    }
  };
  return (
    <Ventana titulo="Adjuntar del panel" ancho="max-w-lg" alCerrar={alCerrar}>
      <div className="pnl-hoja-cuerpo space-y-4 p-6">
        <div className="pnl-segmentos flex overflow-hidden rounded-lg border border-border">{([["quotes", "Cotizaciones"], ["invoices", "Facturas"]] as const).map(([c, n]) => <button key={c} type="button" aria-pressed={clase === c} onClick={() => { setLista(null); setError(""); setClase(c); }} className={cn("flex-1 px-4 py-2 text-sm font-medium", clase === c ? "bg-secondary text-white" : "text-muted-foreground")}>{n}</button>)}</div>
        {error && <Fallo texto={error} />}
        {!lista ? !error && <Cargando /> : lista.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">No hay ninguna todavía.</p> : (
          <ul className="cor-documentos">{lista.slice(0, 40).map((d) => <li key={d.id}><button type="button" disabled={!!toma} onClick={() => void tomar(d)}><b>{d.number}</b><span>{d.client_name ?? d.third_party_name ?? ""}</span><small>{toma === d.id ? <Loader2 size={16} className="animate-spin" /> : d.status}</small></button></li>)}</ul>
        )}
      </div>
    </Ventana>
  );
}
