"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, AtSign, Camera, Copy, Filter, Folder, HardDrive, Palette, PenLine, Plus, Signature, TextQuote, Trash2 } from "lucide-react";
import { avisar, confirmar } from "@voltac/core/dialogos";
import { hoy, sumarDias, verDia } from "@voltac/core/fechas";
import { CAMPO, Campo, Fallo, PieFormulario, Ventana } from "@voltac/core/piezas";
import { DISENOS, FIRMA_VACIA, type Ajustes as Preferencias, type Buzon, type CarpetaPropia, type DatosFirma, type Diseno, type Firma, type Regla, type Respuesta } from "@/lib/bandeja/comun";
import { TONOS } from "@voltac/core/gestion/comun";
import { borrarHerramienta, conectarBuzon, guardarAjustes, guardarCarpeta, guardarCuenta, guardarFirma, guardarRegla, guardarRespuesta, ponerAcceso, ponerAusente, quitarBuzon, subirFoto } from "../actions";
import { inicial } from "../client";
import { Editor } from "../Editor";
import "@voltac/core/panel/gestion.css";
import "@/components/panel/editor.css";
import "../bandeja.css";

type FirmaVista = Firma & { html: string };
interface Datos {
  dueno: boolean;
  buzones: Buzon[];
  firmas: FirmaVista[];
  respuestas: Respuesta[];
  reglas: Regla[];
  ajustes: Preferencias;
  empresas: { id: number; nombre: string }[];
  carpetas: CarpetaPropia[];
  personas: { usuario: string; nombre: string }[];
  accesos: { buzon_id: number; usuario: string }[];
  copia: Record<number, { n: number; guardados: number; atascados: number }>;
  alcances: string;
}
const PARTES = [
  { clave: "buzones", nombre: "Buzones", icono: AtSign },
  { clave: "firmas", nombre: "Firmas", icono: Signature },
  { clave: "respuestas", nombre: "Respuestas guardadas", icono: TextQuote },
  { clave: "orden", nombre: "Carpetas y reglas", icono: Filter },
  { clave: "espacio", nombre: "Espacio", icono: HardDrive },
  { clave: "aspecto", nombre: "Lectura y envío", icono: Palette },
] as const;
type Parte = (typeof PARTES)[number]["clave"];
type Hecho = { error?: string };
const SIN_RED = { error: "No hay conexión. Intenta de nuevo." };

/** Lo que hacen todos los formularios: guardar, avisar y cerrar. */
function useGuardar(alCerrar: () => void) {
  const router = useRouter();
  const [guardando, setGuardando] = React.useState(false);
  const [error, setError] = React.useState("");
  const guardar = async (trabajo: () => Promise<Hecho>, dicho = "Guardado.") => {
    setGuardando(true);
    setError("");
    const r = await trabajo().catch(() => SIN_RED as Hecho);
    setGuardando(false);
    if (r.error) return setError(r.error);
    avisar(dicho);
    router.refresh();
    alCerrar();
  };
  return { guardar, guardando, error };
}
async function borrar(tabla: Parameters<typeof borrarHerramienta>[0], id: number, nombre: string, texto: string, listo: () => void) {
  if (!(await confirmar({ titulo: `¿Borrar «${nombre}»?`, texto, aceptar: "Borrar", peligro: true }))) return;
  const r = await borrarHerramienta(tabla, id).catch(() => SIN_RED as Hecho);
  avisar(r.error ?? "Borrado.", r.error ? "mal" : "bien");
  listo();
}

export function Ajustes(d: Datos) {
  const [parte, setParte] = React.useState<Parte>("buzones");
  return (
    <div className="space-y-6">
      <div className="pnl-cartel">
        <Link href="/admin/bandeja" className="pnl-atras inline-flex items-center"><ArrowLeft size={18} /> Correo</Link>
        <h1 className="text-3xl font-black tracking-tight text-secondary">Ajustes del correo</h1>
      </div>
      <div className="pnl-pestanas">
        <nav aria-label="Partes de los ajustes">
          {PARTES.map(({ clave, nombre, icono: Icono }) => <button key={clave} type="button" aria-current={parte === clave ? "page" : undefined} onClick={() => setParte(clave)} className="flex items-center"><Icono size={18} /> {nombre}</button>)}
        </nav>
      </div>
      <div className="cor-ajustes">
        {parte === "buzones" && <Buzones {...d} />}
        {parte === "firmas" && <Firmas {...d} />}
        {parte === "respuestas" && <Respuestas {...d} />}
        {parte === "orden" && <Orden {...d} />}
        {parte === "espacio" && <Espacio {...d} />}
        {parte === "aspecto" && <Aspecto {...d} />}
      </div>
    </div>
  );
}

/* ── Buzones ─────────────────────────────────────────────────────────── */

function Buzones(d: Datos) {
  const router = useRouter();
  const [conecta, setConecta] = React.useState(false);
  const [edita, setEdita] = React.useState<Buzon | null>(null);
  const [ausente, setAusente] = React.useState<Buzon | null>(null);
  const foto = async (b: Buzon, archivo?: File) => {
    if (!archivo) return;
    const f = new FormData();
    f.append("foto", archivo);
    const s = await subirFoto(f).catch(() => ({ error: "No se pudo subir la foto.", url: undefined }));
    const r = s.error ? s : await guardarCuenta(b.id, { foto: s.url }).catch(() => SIN_RED as Hecho);
    avisar(r.error ?? "Foto cambiada.", r.error ? "mal" : "bien");
    router.refresh();
  };
  return (
    <>
      {d.buzones.map((b) => {
        const tono = TONOS[b.tono] ?? TONOS.azul;
        return (
          <section key={b.id} className="cor-caja space-y-4">
            <div className="cor-buzon">
              <span className="cor-buzon__foto">{b.foto ? <img src={b.foto} alt="" className="cor-inicial" /> : <span className="cor-inicial" style={{ background: tono.fondo, color: tono.tinta }}>{inicial(b.nombre || b.direccion)}</span>}</span>
              <span>
                <b>{b.direccion}</b>
                <small>{b.nombre ? `Sale como «${b.nombre}»` : "Sin nombre para mostrar"}{" · "}{d.firmas.find((f) => f.id === b.firma_id)?.nombre ? `firma «${d.firmas.find((f) => f.id === b.firma_id)!.nombre}»` : "sin firma"}</small>
                {b.remitentes.length > 1 && <small>También escribe como {b.remitentes.filter((r) => r.correo !== b.direccion).map((r) => r.correo).join(", ")}</small>}
                {b.ausente && <small>Respuesta automática hasta el {verDia(b.ausente.hasta, { day: "numeric", month: "long" })}</small>}
              </span>
              <span className="cor-botones">
                <button type="button" onClick={() => setEdita(b)}><PenLine size={17} /> Editar</button>
                <label><Camera size={17} /> Foto<input type="file" accept="image/*" hidden onChange={(e) => { void foto(b, e.target.files?.[0]); e.target.value = ""; }} /></label>
                <button type="button" onClick={() => setAusente(b)}>Respuesta automática</button>
              </span>
            </div>
            {b.problema && <Fallo texto={b.problema} />}
            {d.dueno && d.personas.length > 0 && (
              <fieldset>
                <legend className="mb-1 text-sm font-semibold">Quién más lo puede abrir</legend>
                <div className="flex flex-wrap gap-x-6">
                  {d.personas.map((p) => (
                    <label key={p.usuario} className="flex min-h-11 items-center gap-2.5 text-sm"><input type="checkbox" className="h-4 w-4" defaultChecked={d.accesos.some((a) => a.buzon_id === b.id && a.usuario === p.usuario)} onChange={async (e) => { const caja = e.currentTarget; const si = caja.checked; const r = await ponerAcceso(b.id, p.usuario, si).catch(() => SIN_RED as Hecho); if (r.error) caja.checked = !si; avisar(r.error ?? (si ? `${p.nombre} ya lo puede abrir.` : `${p.nombre} ya no lo puede abrir.`), r.error ? "mal" : "bien"); }} /> {p.nombre}</label>
                  ))}
                </div>
              </fieldset>
            )}
          </section>
        );
      })}
      {d.dueno && (conecta || !d.buzones.length ? <Conectar alcances={d.alcances} alCerrar={() => setConecta(false)} primero={!d.buzones.length} /> : <button type="button" onClick={() => setConecta(true)} className="inline-flex h-12 w-fit items-center gap-2 rounded-lg bg-primary px-6 text-sm font-semibold text-white"><Plus size={18} /> Conectar otro buzón</button>)}
      <p className="max-w-[68ch] text-sm text-muted-foreground">La foto se ve en el panel. La que ve quien recibe tus correos en Gmail sale de la cuenta de Google con esa misma dirección.</p>
      {edita && <EditarBuzon b={edita} firmas={d.firmas} dueno={d.dueno} alCerrar={() => setEdita(null)} />}
      {ausente && <AusenteBuzon b={ausente} alCerrar={() => setAusente(null)} />}
    </>
  );
}

function Conectar({ alcances, primero, alCerrar }: { alcances: string; primero: boolean; alCerrar: () => void }) {
  const [f, setF] = React.useState({ cliente: "", secreto: "", codigo: "" });
  const { guardar, guardando, error } = useGuardar(() => { setF({ cliente: "", secreto: "", codigo: "" }); alCerrar(); });
  const pon = (c: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [c]: e.target.value });
  return (
    <section className="cor-caja space-y-5">
      <h2>{primero ? "Conecta el primer buzón" : "Conectar otro buzón"}</h2>
      <p>Se hace una vez por dirección, con la sesión de Zoho de esa misma dirección. El permiso queda cifrado en tu servidor y lo puedes retirar cuando quieras desde Zoho.</p>
      <ol className="cor-pasos">
        <li><span>Abre Zoho Mail con el buzón que vas a conectar. En otra pestaña del mismo navegador abre <a href="https://api-console.zoho.com" target="_blank" rel="noreferrer" className="font-semibold text-primary underline underline-offset-4">api-console.zoho.com</a>.</span></li>
        <li><span>Oprime <b>Self Client</b> y luego <b>Create</b>. Si ya existía, ábrelo. En <b>Client Secret</b> están los dos primeros datos.</span></li>
        <li>
          <div>En <b>Generate Code</b>, pega esto en Scope, elige 10 minutos, escribe «Panel» en la descripción y oprime Create.
            <code>{alcances}</code>
            <button type="button" className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary" onClick={() => void navigator.clipboard.writeText(alcances).then(() => avisar("Copiado."), () => avisar("No se pudo copiar. Selecciónalo a mano.", "mal"))}><Copy size={17} /> Copiar</button>
          </div>
        </li>
        <li><span>Si pregunta el portal o la organización, elige la tuya. Copia el código que aparece y complétalo aquí antes de que venza.</span></li>
      </ol>
      <form className="grid gap-4 sm:grid-cols-3" autoComplete="off" onSubmit={(e) => { e.preventDefault(); void guardar(() => conectarBuzon(f), "Conectado. Los correos van llegando."); }}>
        <Campo rotulo="Client ID"><input value={f.cliente} onChange={pon("cliente")} autoComplete="off" spellCheck={false} className={CAMPO} /></Campo>
        <Campo rotulo="Client Secret"><input type="password" value={f.secreto} onChange={pon("secreto")} autoComplete="new-password" className={CAMPO} /></Campo>
        <Campo rotulo="Código"><input type="password" value={f.codigo} onChange={pon("codigo")} autoComplete="new-password" className={CAMPO} /></Campo>
        {error && <div className="sm:col-span-3"><Fallo texto={error} /></div>}
        <div className="flex gap-3 sm:col-span-3">
          <button type="submit" disabled={guardando} className="h-12 rounded-lg bg-primary px-6 text-sm font-semibold text-white disabled:opacity-60">{guardando ? "Conectando…" : "Conectar"}</button>
          {!primero && <button type="button" onClick={alCerrar} className="h-12 px-4 text-sm font-semibold">Ahora no</button>}
        </div>
      </form>
    </section>
  );
}

function EditarBuzon({ b, firmas, dueno, alCerrar }: { b: Buzon; firmas: FirmaVista[]; dueno: boolean; alCerrar: () => void }) {
  const [f, setF] = React.useState({ nombre: b.nombre, firma_id: b.firma_id, tono: b.tono });
  const { guardar, guardando, error } = useGuardar(alCerrar);
  return (
    <Ventana titulo={b.direccion} ancho="max-w-lg" alCerrar={alCerrar}>
      <form onSubmit={(e) => { e.preventDefault(); void guardar(() => guardarCuenta(b.id, f)); }}>
        <div className="pnl-hoja-cuerpo space-y-4 p-6">
          <Campo rotulo="Nombre que ve quien recibe"><input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} className={CAMPO} /></Campo>
          <Campo rotulo="Firma de siempre"><select value={f.firma_id ?? ""} onChange={(e) => setF({ ...f, firma_id: Number(e.target.value) || null })} className={CAMPO}><option value="">Sin firma</option>{firmas.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select></Campo>
          <Tono valor={f.tono} alCambiar={(tono) => setF({ ...f, tono })} />
          {dueno && <button type="button" className="min-h-11 text-sm font-semibold text-red-700" onClick={async () => { if (await confirmar({ titulo: "¿Quitar este buzón del panel?", texto: "Los correos siguen en Zoho. Se borra la copia del panel.", aceptar: "Quitar", peligro: true })) void guardar(() => quitarBuzon(b.id), "Ya no está en el panel."); }}>Quitar del panel</button>}
        </div>
        <PieFormulario guardando={guardando} texto="Guardar" error={error} />
      </form>
    </Ventana>
  );
}

function Tono({ valor, alCambiar }: { valor: string; alCambiar: (t: string) => void }) {
  return (
    <fieldset>
      <legend className="mb-1 text-sm font-medium">Color</legend>
      <div className="flex flex-wrap gap-2">{Object.entries(TONOS).map(([c, t]) => <button key={c} type="button" aria-pressed={valor === c} aria-label={t.nombre} title={t.nombre} onClick={() => alCambiar(c)} style={{ background: t.fondo, outline: valor === c ? "3px solid #17181f" : undefined, outlineOffset: 2 }} className="h-11 w-11 rounded" />)}</div>
    </fieldset>
  );
}

function AusenteBuzon({ b, alCerrar }: { b: Buzon; alCerrar: () => void }) {
  const [f, setF] = React.useState(b.ausente ?? { asunto: "Estoy fuera de la oficina", texto: "Gracias por escribir. Estoy fuera de la oficina y respondo a mi regreso.", desde: hoy(), hasta: sumarDias(hoy(), 7) });
  const { guardar, guardando, error } = useGuardar(alCerrar);
  return (
    <Ventana titulo="Respuesta automática" detalle={b.direccion} ancho="max-w-lg" alCerrar={alCerrar}>
      <form onSubmit={(e) => { e.preventDefault(); void guardar(() => ponerAusente(b.id, f), "Zoho responde solo en esas fechas."); }}>
        <div className="pnl-hoja-cuerpo grid grid-cols-2 gap-4 p-6">
          <Campo rotulo="Desde"><input type="date" value={f.desde} onChange={(e) => setF({ ...f, desde: e.target.value })} className={CAMPO} /></Campo>
          <Campo rotulo="Hasta"><input type="date" min={f.desde} value={f.hasta} onChange={(e) => setF({ ...f, hasta: e.target.value })} className={CAMPO} /></Campo>
          <Campo rotulo="Asunto" className="col-span-2"><input value={f.asunto} onChange={(e) => setF({ ...f, asunto: e.target.value })} className={CAMPO} /></Campo>
          <Campo rotulo="Qué se responde" className="col-span-2"><textarea rows={5} value={f.texto} onChange={(e) => setF({ ...f, texto: e.target.value })} className={CAMPO} /></Campo>
        </div>
        <PieFormulario guardando={guardando} texto={b.ausente ? "Guardar" : "Encender"} error={error} extra={b.ausente && <button type="button" onClick={() => void guardar(() => ponerAusente(b.id, null), "Apagada.")} className="mr-auto min-h-11 px-3 text-sm font-semibold text-red-700">Apagar</button>} />
      </form>
    </Ventana>
  );
}

/* ── Firmas y respuestas ─────────────────────────────────────────────── */

const Muestra = ({ html, titulo }: { html: string; titulo: string }) => <div className="cor-muestra"><iframe title={titulo} sandbox="" srcDoc={`<body style="margin:14px;font-family:Arial">${html}</body>`} /></div>;

function Firmas({ firmas }: Datos) {
  const router = useRouter();
  const [abre, setAbre] = React.useState<FirmaVista | "nueva" | null>(null);
  return (
    <>
      <section className="cor-caja space-y-4">
        <h2>Firmas</h2>
        <p>Cada buzón tiene la suya de siempre, y al escribir se puede escoger otra.</p>
        {firmas.length > 0 && (
          <ul className="grid gap-5 lg:grid-cols-2">
            {firmas.map((f) => (
              <li key={f.id} className="space-y-2">
                <span className="flex items-center justify-between gap-3"><b>{f.nombre}</b><span className="cor-botones"><button type="button" onClick={() => setAbre(f)}><PenLine size={17} /> Editar</button><button type="button" aria-label={`Borrar la firma ${f.nombre}`} onClick={() => void borrar("firmas", f.id, f.nombre, "Los buzones que la usan quedan sin firma.", () => router.refresh())}><Trash2 size={17} /></button></span></span>
                <Muestra html={f.html} titulo={`Firma ${f.nombre}`} />
              </li>
            ))}
          </ul>
        )}
        <button type="button" onClick={() => setAbre("nueva")} className="inline-flex h-12 items-center gap-2 rounded-lg bg-primary px-6 text-sm font-semibold text-white"><Plus size={18} /> Nueva firma</button>
      </section>
      {abre && <FormularioFirma firma={abre === "nueva" ? undefined : abre} alCerrar={() => setAbre(null)} />}
    </>
  );
}

function FormularioFirma({ firma, alCerrar }: { firma?: FirmaVista; alCerrar: () => void }) {
  const [nombre, setNombre] = React.useState(firma?.nombre ?? "");
  const [f, setF] = React.useState<DatosFirma>(firma?.datos ?? FIRMA_VACIA);
  const [codigo, setCodigo] = React.useState(!!firma?.datos.html);
  const [subiendo, setSubiendo] = React.useState(false);
  const { guardar, guardando, error } = useGuardar(alCerrar);
  const pon = (c: keyof DatosFirma) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [c]: e.target.value });
  const foto = async (archivo?: File) => {
    if (!archivo) return;
    const d = new FormData();
    d.append("foto", archivo);
    setSubiendo(true);
    const r = await subirFoto(d).catch(() => ({ error: "No se pudo subir la foto.", url: undefined }));
    setSubiendo(false);
    if (r.error) return avisar(r.error, "mal");
    setF((x) => ({ ...x, foto: r.url! }));
  };
  return (
    <Ventana titulo={firma ? "Editar la firma" : "Nueva firma"} cambios={nombre !== (firma?.nombre ?? "") || JSON.stringify(f) !== JSON.stringify(firma?.datos ?? FIRMA_VACIA)} ancho="max-w-xl" alCerrar={alCerrar}>
      <form onSubmit={(e) => { e.preventDefault(); void guardar(() => guardarFirma(firma?.id ?? null, nombre, codigo ? f : { ...f, html: "" })); }}>
        <div className="pnl-hoja-cuerpo grid grid-cols-2 gap-4 p-6">
          <Campo rotulo="Cómo la llamas" className="col-span-2"><input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ventas" className={CAMPO} /></Campo>
          <div className="pnl-segmentos col-span-2 flex overflow-hidden rounded-lg border border-border">{[["Llenar los datos", false], ["Pegar una hecha", true]].map(([t, v]) => <button key={String(t)} type="button" aria-pressed={codigo === v} onClick={() => setCodigo(v as boolean)} className={`flex-1 px-4 py-2 text-sm font-medium ${codigo === v ? "bg-secondary text-white" : "text-muted-foreground"}`}>{t}</button>)}</div>
          {codigo ? (
            <Campo rotulo="Código HTML de la firma" className="col-span-2"><textarea rows={9} spellCheck={false} value={f.html} onChange={pon("html")} className={`${CAMPO} font-mono`} /><span className="mt-1 block text-sm text-muted-foreground">Se conservan textos, enlaces, tablas e imágenes. Las imágenes deben estar en una dirección pública.</span></Campo>
          ) : (
            <>
              <Campo rotulo="Nombre"><input value={f.nombre} onChange={pon("nombre")} className={CAMPO} /></Campo>
              <Campo rotulo="Cargo"><input value={f.cargo} onChange={pon("cargo")} className={CAMPO} /></Campo>
              <Campo rotulo="Teléfono"><input value={f.telefono} onChange={pon("telefono")} className={CAMPO} /></Campo>
              <Campo rotulo="Correo"><input value={f.correo} onChange={pon("correo")} className={CAMPO} /></Campo>
              <Campo rotulo="Página web"><input value={f.web} onChange={pon("web")} className={CAMPO} /></Campo>
              <Campo rotulo="Color del nombre"><input type="color" value={f.color} onChange={pon("color")} className={`${CAMPO} h-11 p-1`} /></Campo>
              <Campo rotulo="Nota pequeña" className="col-span-2"><input value={f.nota} onChange={pon("nota")} placeholder="Lunes a viernes, 8:00 a 17:00" className={CAMPO} /></Campo>
              <div className="cor-botones col-span-2 items-center">
                {f.foto && <img src={f.foto} alt="Foto de la firma" className="h-14 w-14 rounded object-cover" />}
                <label><Camera size={17} /> {subiendo ? "Subiendo…" : f.foto ? "Cambiar la foto" : "Poner foto o logo"}<input type="file" accept="image/*" hidden onChange={(e) => { void foto(e.target.files?.[0]); e.target.value = ""; }} /></label>
                {f.foto && <button type="button" onClick={() => setF({ ...f, foto: "" })}>Quitarla</button>}
              </div>
            </>
          )}
        </div>
        <PieFormulario guardando={guardando || subiendo} texto="Guardar" error={error} />
      </form>
    </Ventana>
  );
}

function Respuestas({ respuestas }: Datos) {
  const router = useRouter();
  const [abre, setAbre] = React.useState<Respuesta | "nueva" | null>(null);
  return (
    <>
      <section className="cor-caja space-y-4">
        <h2>Respuestas guardadas</h2>
        <p>Textos que se repiten: una bienvenida, los datos para facturar, cómo llegar. Al escribir se ponen con dos toques.</p>
        <ul className="cor-filas">{respuestas.map((r) => <li key={r.id}><span><b>{r.nombre}</b><small className="block truncate text-muted-foreground">{r.cuerpo.replace(/<[^>]*>/g, " ").slice(0, 120)}</small></span><span className="cor-botones"><button type="button" onClick={() => setAbre(r)}><PenLine size={17} /> Editar</button><button type="button" aria-label={`Borrar ${r.nombre}`} onClick={() => void borrar("respuestas", r.id, r.nombre, "", () => router.refresh())}><Trash2 size={17} /></button></span></li>)}</ul>
        <button type="button" onClick={() => setAbre("nueva")} className="inline-flex h-12 items-center gap-2 rounded-lg bg-primary px-6 text-sm font-semibold text-white"><Plus size={18} /> Nueva respuesta</button>
      </section>
      {abre && <FormularioRespuesta r={abre === "nueva" ? undefined : abre} alCerrar={() => setAbre(null)} />}
    </>
  );
}
function FormularioRespuesta({ r, alCerrar }: { r?: Respuesta; alCerrar: () => void }) {
  const [inicio] = React.useState({ nombre: r?.nombre ?? "", asunto: r?.asunto ?? "", cuerpo: r?.cuerpo ?? "" });
  const [f, setF] = React.useState(inicio);
  const { guardar, guardando, error } = useGuardar(alCerrar);
  return (
    <Ventana titulo={r ? "Editar la respuesta" : "Nueva respuesta"} cambios={JSON.stringify(f) !== JSON.stringify(inicio)} ancho="max-w-xl" alCerrar={alCerrar}>
      <form onSubmit={(e) => { e.preventDefault(); void guardar(() => guardarRespuesta(r?.id ?? null, f)); }}>
        <div className="pnl-hoja-cuerpo space-y-4 p-6">
          <Campo rotulo="Cómo la llamas"><input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} className={CAMPO} /></Campo>
          <Campo rotulo="Asunto, si el correo no tiene"><input value={f.asunto} onChange={(e) => setF({ ...f, asunto: e.target.value })} className={CAMPO} /></Campo>
          <Editor valor={f.cuerpo} alCambiar={(cuerpo) => setF((x) => ({ ...x, cuerpo }))} rotulo="Texto de la respuesta" />
        </div>
        <PieFormulario guardando={guardando} texto="Guardar" error={error} />
      </form>
    </Ventana>
  );
}

/* ── Carpetas y reglas ───────────────────────────────────────────────── */

const CAMPOS = { de: "Quien lo envía tiene", para: "El destinatario tiene", asunto: "El asunto tiene" } as const;

function Orden(d: Datos) {
  const router = useRouter();
  const [carpeta, setCarpeta] = React.useState<CarpetaPropia | "nueva" | null>(null);
  const [regla, setRegla] = React.useState<Regla | "nueva" | null>(null);
  const que = (r: Regla) => [r.hacer.empresa_id && `va a ${d.empresas.find((e) => e.id === r.hacer.empresa_id)?.nombre ?? "una empresa borrada"}`, r.hacer.carpeta_id && `se guarda en «${d.carpetas.find((c) => c.id === r.hacer.carpeta_id)?.nombre}»`, r.hacer.leido && "se marca leído", r.hacer.destacado && "se destaca", r.hacer.archivar && "se archiva"].filter(Boolean).join(", ");
  return (
    <>
      <section className="cor-caja space-y-4">
        <h2>Carpetas</h2>
        <p>Las de tus clientes se crean solas. Estas son para lo demás.</p>
        <ul className="cor-filas">{d.carpetas.map((c) => <li key={c.id}><span className="flex items-center gap-3"><Folder size={20} fill={(TONOS[c.tono] ?? TONOS.azul).fondo} /> <b>{c.nombre}</b></span><span className="cor-botones"><button type="button" onClick={() => setCarpeta(c)}><PenLine size={17} /> Editar</button><button type="button" aria-label={`Borrar la carpeta ${c.nombre}`} onClick={() => void borrar("carpetas", c.id, c.nombre, "Los correos no se borran: quedan sin carpeta. Sus reglas sí se borran.", () => router.refresh())}><Trash2 size={17} /></button></span></li>)}</ul>
        <button type="button" onClick={() => setCarpeta("nueva")} className="inline-flex h-12 items-center gap-2 rounded-lg bg-primary px-6 text-sm font-semibold text-white"><Plus size={18} /> Nueva carpeta</button>
      </section>
      <section className="cor-caja space-y-4">
        <h2>Reglas</h2>
        <p>Lo que se hace solo con cada correo que llega.</p>
        <ul className="cor-filas">{d.reglas.map((r) => <li key={r.id}><span><b>{CAMPOS[r.campo]} «{r.valor}»</b><small className="block text-muted-foreground">{que(r)}{!r.activa && " · apagada"}</small></span><span className="cor-botones"><button type="button" onClick={() => setRegla(r)}><PenLine size={17} /> Editar</button><button type="button" aria-label={`Borrar la regla de ${r.valor}`} onClick={() => void borrar("reglas", r.id, r.valor, "Lo que ya ordenó se queda como está.", () => router.refresh())}><Trash2 size={17} /></button></span></li>)}</ul>
        <button type="button" onClick={() => setRegla("nueva")} className="inline-flex h-12 items-center gap-2 rounded-lg bg-primary px-6 text-sm font-semibold text-white"><Plus size={18} /> Nueva regla</button>
      </section>
      {carpeta && <FormularioCarpeta c={carpeta === "nueva" ? undefined : carpeta} alCerrar={() => setCarpeta(null)} />}
      {regla && <FormularioRegla r={regla === "nueva" ? undefined : regla} {...d} alCerrar={() => setRegla(null)} />}
    </>
  );
}
function FormularioCarpeta({ c, alCerrar }: { c?: CarpetaPropia; alCerrar: () => void }) {
  const [f, setF] = React.useState({ nombre: c?.nombre ?? "", tono: c?.tono ?? "azul" });
  const { guardar, guardando, error } = useGuardar(alCerrar);
  return (
    <Ventana titulo={c ? "Editar la carpeta" : "Nueva carpeta"} ancho="max-w-md" alCerrar={alCerrar}>
      <form onSubmit={(e) => { e.preventDefault(); void guardar(() => guardarCarpeta(c?.id ?? null, f.nombre, f.tono)); }}>
        <div className="pnl-hoja-cuerpo space-y-4 p-6"><Campo rotulo="Nombre"><input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} className={CAMPO} /></Campo><Tono valor={f.tono} alCambiar={(tono) => setF({ ...f, tono })} /></div>
        <PieFormulario guardando={guardando} texto="Guardar" error={error} />
      </form>
    </Ventana>
  );
}
function FormularioRegla({ r, empresas, carpetas, alCerrar }: { r?: Regla; empresas: Datos["empresas"]; carpetas: CarpetaPropia[]; alCerrar: () => void }) {
  const [f, setF] = React.useState({ campo: r?.campo ?? ("de" as Regla["campo"]), valor: r?.valor ?? "", hacer: r?.hacer ?? {}, activa: r ? !!r.activa : true, aplicar: !r });
  const { guardar, guardando, error } = useGuardar(alCerrar);
  const hacer = (h: Regla["hacer"]) => setF({ ...f, hacer: { ...f.hacer, ...h } });
  const Casilla = ({ rotulo, valor, alCambiar }: { rotulo: string; valor: boolean; alCambiar: (v: boolean) => void }) => <label className="flex min-h-11 items-center gap-2.5 text-sm font-medium"><input type="checkbox" checked={valor} onChange={(e) => alCambiar(e.target.checked)} className="h-4 w-4" /> {rotulo}</label>;
  return (
    <Ventana titulo={r ? "Editar la regla" : "Nueva regla"} ancho="max-w-lg" alCerrar={alCerrar}>
      <form onSubmit={(e) => { e.preventDefault(); void guardar(() => guardarRegla(r?.id ?? null, f)); }}>
        <div className="pnl-hoja-cuerpo grid grid-cols-2 gap-4 p-6">
          <Campo rotulo="Cuando"><select value={f.campo} onChange={(e) => setF({ ...f, campo: e.target.value as Regla["campo"] })} className={CAMPO}>{Object.entries(CAMPOS).map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></Campo>
          <Campo rotulo="Este texto"><input value={f.valor} onChange={(e) => setF({ ...f, valor: e.target.value })} placeholder="@dian.gov.co" className={CAMPO} /></Campo>
          <Campo rotulo="Ponerlo en la empresa"><select value={f.hacer.empresa_id ?? ""} onChange={(e) => hacer({ empresa_id: Number(e.target.value) || undefined })} className={CAMPO}><option value="">Ninguna</option>{empresas.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select></Campo>
          <Campo rotulo="Ponerlo en la carpeta"><select value={f.hacer.carpeta_id ?? ""} onChange={(e) => hacer({ carpeta_id: Number(e.target.value) || undefined })} className={CAMPO}><option value="">Ninguna</option>{carpetas.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select></Campo>
          <div className="col-span-2">
            {Casilla({ rotulo: "Marcarlo como leído", valor: !!f.hacer.leido, alCambiar: (leido) => hacer({ leido }) })}
            {Casilla({ rotulo: "Destacarlo", valor: !!f.hacer.destacado, alCambiar: (destacado) => hacer({ destacado }) })}
            {Casilla({ rotulo: "Archivarlo sin pasar por la entrada", valor: !!f.hacer.archivar, alCambiar: (archivar) => hacer({ archivar }) })}
            <hr className="my-2 border-border" />
            {Casilla({ rotulo: "Ordenar también los que ya llegaron", valor: f.aplicar, alCambiar: (aplicar) => setF({ ...f, aplicar }) })}
            {r && Casilla({ rotulo: "La regla está encendida", valor: f.activa, alCambiar: (activa) => setF({ ...f, activa }) })}
          </div>
        </div>
        <PieFormulario guardando={guardando} texto="Guardar" error={error} />
      </form>
    </Ventana>
  );
}

/* ── Espacio ─────────────────────────────────────────────────────────── */

const gb = (kb: number) => `${(kb / 1048576).toLocaleString("es-CO", { maximumFractionDigits: 2 })} GB`;

function Espacio({ buzones, ajustes, copia, dueno }: Datos) {
  const [desde, setDesde] = React.useState(ajustes.archivarDesde);
  const { guardar, guardando, error } = useGuardar(() => {});
  return (
    <>
      <section className="cor-caja space-y-4">
        <h2>Qué pasa cuando se llena</h2>
        <p>Zoho da 5 GB gratis por buzón. Al pasar del {ajustes.archivarDesde} %, los correos más viejos se mudan a tu servidor hasta bajar al {ajustes.archivarHasta} %. Los sigues viendo aquí igual que los demás. De Zoho solo se borra lo que ya se copió y se comprobó.</p>
        <p className="max-w-[68ch] text-muted-foreground">Nunca se mudan los destacados, los que no se han leído ni los del último mes.</p>
        {dueno && (
          <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); void guardar(() => guardarAjustes({ archivarDesde: desde, archivarHasta: desde - 10 })); }}>
            <Campo rotulo="Empezar a archivar al" className="w-44"><select value={desde} onChange={(e) => setDesde(Number(e.target.value))} className={CAMPO}>{[50, 60, 70, 80, 90].map((n) => <option key={n} value={n}>{n} % de lleno</option>)}</select></Campo>
            <button type="submit" disabled={guardando || desde === ajustes.archivarDesde} className="h-11 rounded-lg bg-primary px-6 text-sm font-semibold text-white disabled:opacity-50">Guardar</button>
            {error && <Fallo texto={error} />}
          </form>
        )}
      </section>
      {buzones.map((b) => {
        const parte = b.cupo ? (b.usado / b.cupo) * 100 : 0;
        const c = copia[b.id] ?? { n: 0, guardados: 0, atascados: 0 };
        return (
          <section key={b.id} className="cor-caja">
            <h2>{b.direccion}</h2>
            <div className="cor-cupo" role="img" aria-label={`${Math.round(parte)} % de lleno`}><i style={{ width: `${Math.min(100, parte)}%` }} /><u style={{ left: `${ajustes.archivarDesde}%` }} /></div>
            <p>{b.cupo ? `${gb(b.usado)} de ${gb(b.cupo)}, el ${parte.toLocaleString("es-CO", { maximumFractionDigits: 1 })} %.` : "Todavía no se ha medido."} {c.n.toLocaleString("es-CO")} correos en el panel, {c.guardados ? `${c.guardados.toLocaleString("es-CO")} de ellos solo en tu servidor` : "ninguno archivado en el servidor"}.</p>
            {c.atascados > 0 && <p className="mt-1">{c.atascados} no se dejaron copiar completos y se quedaron en Zoho.</p>}
          </section>
        );
      })}
    </>
  );
}

/* ── Lectura y envío ─────────────────────────────────────────────────── */

function Aspecto({ ajustes, empresas }: Datos) {
  const [f, setF] = React.useState(ajustes);
  const { guardar, guardando, error } = useGuardar(() => {});
  const siempre = empresas.filter((e) => f.asisteSiempre.includes(e.id));
  return (
    <form className="cor-caja space-y-5" onSubmit={(e) => { e.preventDefault(); void guardar(() => guardarAjustes({ deshacer: f.deshacer, densidad: f.densidad, imagenes: f.imagenes, letra: f.letra, diseno: f.diseno, asisteSiempre: f.asisteSiempre })); }}>
      <h2>Lectura y envío</h2>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Campo rotulo="Tamaño de la letra"><select value={f.letra} onChange={(e) => setF({ ...f, letra: Number(e.target.value) })} className={CAMPO}>{[[14, "Pequeña"], [16, "Normal"], [18, "Grande"], [20, "Muy grande"]].map(([n, t]) => <option key={n} value={n}>{t}</option>)}</select></Campo>
        <Campo rotulo="Lista"><select value={f.densidad} onChange={(e) => setF({ ...f, densidad: e.target.value as Preferencias["densidad"] })} className={CAMPO}><option value="amplia">Con resumen</option><option value="compacta">Compacta</option></select></Campo>
        <Campo rotulo="Imágenes de internet"><select value={f.imagenes} onChange={(e) => setF({ ...f, imagenes: e.target.value as Preferencias["imagenes"] })} className={CAMPO}><option value="preguntar">Preguntar antes de mostrarlas</option><option value="siempre">Mostrarlas siempre</option></select></Campo>
        <Campo rotulo="Tiempo para deshacer un envío"><select value={f.deshacer} onChange={(e) => setF({ ...f, deshacer: Number(e.target.value) })} className={CAMPO}>{[[0, "Sale de una vez"], [5, "5 segundos"], [10, "10 segundos"], [20, "20 segundos"], [30, "30 segundos"]].map(([n, t]) => <option key={n} value={n}>{t}</option>)}</select></Campo>
        <Campo rotulo="Diseño de los correos nuevos"><select value={f.diseno} onChange={(e) => setF({ ...f, diseno: e.target.value as Diseno })} className={CAMPO}>{Object.entries(DISENOS).filter(([c]) => c !== "boton").map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></Campo>
      </div>
      {siempre.length > 0 && <div><b className="text-sm">El asistente entra sin preguntar a las reuniones de</b><ul className="cor-filas">{siempre.map((e) => <li key={e.id}><span>{e.nombre}</span><span className="cor-botones"><button type="button" onClick={() => setF({ ...f, asisteSiempre: f.asisteSiempre.filter((x) => x !== e.id) })}>Que pregunte</button></span></li>)}</ul></div>}
      {error && <Fallo texto={error} />}
      <button type="submit" disabled={guardando || JSON.stringify(f) === JSON.stringify(ajustes)} className="h-12 rounded-lg bg-primary px-6 text-sm font-semibold text-white disabled:opacity-50">Guardar</button>
    </form>
  );
}
