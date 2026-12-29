"use client";

import * as React from "react";
import { ArrowDown, ArrowUp, Heading2, ImagePlus, Link2, Loader2, Minus, Newspaper, Trash2, Type } from "lucide-react";
import { avisar, confirmar, mensajeDe, preguntar } from "@voltac/core/dialogos";
import { verInstante } from "@voltac/core/fechas";
import { CAMPO, Campo, PieFormulario, Ventana } from "@voltac/core/piezas";
import { cuantos } from "@voltac/core/texto";
import { TONOS } from "@/lib/articulo/tonos";
import { pintar } from "@/lib/correos/pintar";
import { faltaEn, type Ajustes, type BloqueCorreo, type Contacto, type Correo, type Plantilla, type TipoBloque } from "@/lib/correos/tipos";
import { subirFoto } from "../news/pegado";
import { enviarPrueba, guardarCampana, guardarPlantilla, programarCampana } from "./actions";
import { etiquetasEn } from "./Contactos";

export interface ArticuloCorto {
  slug: string;
  titulo: string;
  resumen: string;
  portada: string | null;
}
export type Abierto = { id: number | null; nombre: string; correo: Correo } & ({ clase: "plantilla"; recurso: string | null } | { clase: "envio"; etiquetas: string[]; cuando: string });

const BLOQUES: Record<TipoBloque, { nombre: string; icono: typeof Type; nuevo: Omit<BloqueCorreo, "tipo"> }> = {
  texto: { nombre: "Texto", icono: Type, nuevo: { texto: "" } },
  titulo: { nombre: "Subtítulo", icono: Heading2, nuevo: { texto: "" } },
  articulo: { nombre: "Artículo del blog", icono: Newspaper, nuevo: {} },
  imagen: { nombre: "Imagen", icono: ImagePlus, nuevo: {} },
  boton: { nombre: "Botón", icono: Link2, nuevo: { texto: "", url: "https://voltac.com.co/" } },
  linea: { nombre: "Línea", icono: Minus, nuevo: {} },
};
type Parte = "escribir" | "quien" | "ver";

let siguiente = 0;
/** Cada bloque con su clave: sin ella, al moverlo se quedaría escribiendo en el que tomó su lugar. */
type ConClave = BloqueCorreo & { k: number };
const conClave = (b: BloqueCorreo): ConClave => ({ ...b, k: siguiente++ });

export function Editor({ abierto, plantillas, contactos, articulos, ajustes, alCerrar, alAjustes }: { abierto: Abierto; plantillas: Plantilla[]; contactos: Contacto[]; articulos: ArticuloCorto[]; ajustes: Ajustes; alCerrar: () => void; alAjustes: () => void }) {
  const envio = abierto.clase === "envio";
  const recurso = abierto.clase === "plantilla" ? abierto.recurso : null;
  const [parte, setParte] = React.useState<Parte>("escribir");
  const [id, setId] = React.useState(abierto.id);
  const [nombre, setNombre] = React.useState(abierto.nombre);
  const [cabeza, setCabeza] = React.useState(() => ({ asunto: abierto.correo.asunto, previo: abierto.correo.previo, titular: abierto.correo.titular, tono: abierto.correo.tono }));
  const [bloques, setBloques] = React.useState<ConClave[]>(() => abierto.correo.bloques.map(conClave));
  const [etiquetas, setEtiquetas] = React.useState(abierto.clase === "envio" ? abierto.etiquetas : []);
  const [cuando, setCuando] = React.useState(abierto.clase === "envio" ? abierto.cuando : "");
  const [guardando, setGuardando] = React.useState(false);
  const [error, setError] = React.useState("");

  const correo = React.useMemo<Correo>(() => ({ ...cabeza, bloques: bloques.map(({ k: _k, ...b }) => b) }), [cabeza, bloques]);
  const todo = JSON.stringify({ nombre, correo, etiquetas, cuando });
  const [guardado, setGuardado] = React.useState(todo);
  const activos = contactos.filter((c) => c.estado === "activo");
  const destinos = etiquetas.length ? activos.filter((c) => c.etiquetas.some((e) => etiquetas.includes(e))) : activos;

  const pon = (k: number, x: Partial<BloqueCorreo>) => setBloques((l) => l.map((b) => (b.k === k ? { ...b, ...x } : b)));
  const mover = (i: number, a: number) =>
    setBloques((l) => {
      const n = [...l];
      [n[i], n[a]] = [n[a], n[i]];
      return n;
    });

  /** Guarda y devuelve el número, o nada si no se pudo. */
  const guardar = async (): Promise<number | null> => {
    setGuardando(true);
    setError("");
    try {
      const r = envio ? await guardarCampana(id, nombre || cabeza.asunto, correo, etiquetas) : await guardarPlantilla(id, nombre, correo);
      if (r.error || !r.id) throw new Error(r.error ?? "No se pudo guardar.");
      setId(r.id);
      setGuardado(todo);
      return r.id;
    } catch (e) {
      setError(mensajeDe(e));
      return null;
    } finally {
      setGuardando(false);
    }
  };

  const enviar = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const soloGuardar = !envio || ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value === "borrador";
    if (soloGuardar) {
      if ((await guardar()) === null) return;
      avisar(envio ? "Guardado como borrador." : "Plantilla guardada.");
      return alCerrar();
    }
    const falta = faltaEn(correo);
    if (falta) {
      setParte("escribir");
      return setError(falta);
    }
    if (!destinos.length) {
      setParte("quien");
      return setError(activos.length ? "Nadie tiene esas etiquetas." : "Todavía no hay contactos a quién escribirle.");
    }
    if (!ajustes.conectado) {
      setError("Primero conecta el servicio de correo en Ajustes. Guárdalo como borrador para no perderlo.");
      return;
    }
    const n = await guardar();
    if (n === null) return;
    const dias = Math.ceil(destinos.length / Math.max(1, Math.floor(ajustes.por_dia * 0.9)));
    const si = await confirmar({
      titulo: cuando ? `¿Programarlo para ${cuantos(destinos.length, "persona", "personas")}?` : `¿Enviarlo ya a ${cuantos(destinos.length, "persona", "personas")}?`,
      texto: (
        <>
          <p>«{correo.asunto}»{cuando && `. Sale el ${verInstante(`${cuando}:00-05:00`)}, hora de Colombia, a quien esté en la lista en ese momento`}.</p>
          {dias > 1 && <p className="mt-2">Con {ajustes.por_dia} correos al día, termina en unos {dias} días.</p>}
          {!cuando && <p className="mt-2">Lo que ya salió no se puede recoger.</p>}
        </>
      ),
      aceptar: cuando ? "Programar" : "Enviar ya",
      hacer: async () => (await programarCampana(n, cuando)).error,
    });
    if (!si) return;
    avisar(cuando ? "Programado. Sale solo a esa hora." : "Está saliendo. Va por tandas.");
    alCerrar();
  };

  const probar = () =>
    void preguntar({
      titulo: "Enviar una prueba",
      texto: "Llega tal como le llegaría a los demás, con «[Prueba]» en el asunto.",
      aceptar: "Enviar la prueba",
      campo: { etiqueta: "¿A qué correo?", valor: localStorage.getItem("correo-prueba") ?? ajustes.responder ?? "" },
      hacer: async (para) => {
        const { error: e } = await enviarPrueba(correo, para, recurso);
        if (e) return e;
        localStorage.setItem("correo-prueba", para.trim());
        avisar("Prueba enviada. Mira también en correo no deseado.");
      },
    });

  const partes: [Parte, string][] = [["escribir", "Escribir"], ...(envio ? ([["quien", "A quién y cuándo"]] as [Parte, string][]) : []), ["ver", "Ver"]];
  const vacio = envio && !abierto.id && bloques.length <= 1 && !cabeza.titular && !cabeza.asunto;

  return (
    <Ventana titulo={envio ? (abierto.id ? "Editar envío" : "Nuevo envío") : abierto.id ? "Editar plantilla" : "Nueva plantilla"} detalle={recurso ? "Sale sola cuando alguien pide el documento. Lleva el PDF adjunto, y el primer botón lo descarga." : undefined} ancho="pnl-hoja--editor max-w-7xl" cambios={todo !== guardado} alCerrar={alCerrar}>
      <form onSubmit={(e) => void enviar(e)} className="pnl-escribir" noValidate>
        <div className="pnl-escribir__partes correos-partes" data-dos={envio ? undefined : ""}>
          <div className="pnl-segmentos flex">
            {partes.map(([clave, dice]) => <button key={clave} type="button" data-ver={clave === "ver" ? "" : undefined} aria-pressed={parte === clave} onClick={() => setParte(clave)}>{dice}</button>)}
          </div>
        </div>

        <div className="correos-mesa" data-parte={parte}>
          <div className="correos-mesa__texto pnl-escribir__cuerpo">
            {parte === "quien" ? (
              <Quien etiquetas={etiquetas} alCambiar={setEtiquetas} todas={etiquetasEn(activos)} activos={activos} destinos={destinos.length} cuando={cuando} alCuando={setCuando} />
            ) : (
              <div className="space-y-6">
                {vacio && (
                  <div className="pnl-plantillas">
                    <p className="mb-2 text-sm font-medium">Empezar con</p>
                    <ul>
                      {plantillas.filter((p) => !p.recurso).map((p) => (
                        <li key={p.id}><button type="button" onClick={() => { setCabeza({ asunto: p.asunto, previo: p.previo, titular: p.titular, tono: p.tono }); setBloques(p.bloques.map(conClave)); }}><strong>{p.nombre}</strong>{p.titular}</button></li>
                      ))}
                    </ul>
                  </div>
                )}
                {!envio && <Campo rotulo="Nombre de la plantilla"><input value={nombre} maxLength={80} onChange={(e) => setNombre(e.target.value)} placeholder="Solo lo ves tú" className={CAMPO} /></Campo>}
                <div>
                  <Campo rotulo="Asunto"><input value={cabeza.asunto} maxLength={160} onChange={(e) => setCabeza({ ...cabeza, asunto: e.target.value })} placeholder="Ej.: ¿Quién tiene hoy la herramienta que falta?" className={`${CAMPO} pnl-titular`} /></Campo>
                  {cabeza.asunto.length > 60 && <p className="mt-1 text-sm text-muted-foreground">En un celular se alcanzan a leer unas 40 letras. Tiene {cabeza.asunto.length}.</p>}
                </div>
                <Campo rotulo="Lo que se lee al lado del asunto"><input value={cabeza.previo} maxLength={200} onChange={(e) => setCabeza({ ...cabeza, previo: e.target.value })} placeholder="Una frase que complete el asunto" className={CAMPO} /></Campo>
                <Campo rotulo="Título que abre el correo"><input value={cabeza.titular} maxLength={160} onChange={(e) => setCabeza({ ...cabeza, titular: e.target.value })} className={CAMPO} /></Campo>
                <fieldset>
                  <legend className="mb-2 text-sm font-medium">Color con el que abre</legend>
                  <div className="pnl-tonos">
                    {Object.entries(TONOS).map(([clave, t]) => (
                      <label key={clave} style={{ background: t.fondo, color: t.tinta }}><input type="radio" name="tono" value={clave} checked={cabeza.tono === clave} onChange={() => setCabeza({ ...cabeza, tono: clave })} />{t.nombre}</label>
                    ))}
                  </div>
                </fieldset>

                <div>
                  <p className="mb-2 text-sm font-medium">Contenido</p>
                  <ol className="correos-bloques">
                    {bloques.map((b, i) => (
                      <li key={b.k}>
                        <div className="correos-bloques__cab">
                          <strong>{BLOQUES[b.tipo].nombre}</strong>
                          <button type="button" aria-label="Subir" disabled={!i} onClick={() => mover(i, i - 1)}><ArrowUp size={17} /></button>
                          <button type="button" aria-label="Bajar" disabled={i === bloques.length - 1} onClick={() => mover(i, i + 1)}><ArrowDown size={17} /></button>
                          <button type="button" aria-label="Quitar" onClick={() => setBloques(bloques.filter((x) => x.k !== b.k))}><Trash2 size={17} /></button>
                        </div>
                        <CamposBloque b={b} articulos={articulos} alCambiar={(x) => pon(b.k, x)} />
                      </li>
                    ))}
                  </ol>
                  <div className="correos-agregar">
                    {Object.entries(BLOQUES).map(([tipo, { nombre: dice, icono: Icono, nuevo }]) => (
                      <button key={tipo} type="button" onClick={() => setBloques([...bloques, conClave({ tipo: tipo as TipoBloque, ...nuevo })])}><Icono size={17} /> {dice}</button>
                    ))}
                  </div>
                  <p className="mt-3 text-sm text-muted-foreground">Escribe {"{nombre}"} donde va el nombre de la persona; si no se sabe, se quita solo. Con **asteriscos** queda en negrita, y con [texto](https://…) queda un enlace.</p>
                </div>
              </div>
            )}
          </div>
          <Vista correo={correo} de={ajustes} recurso={recurso} alProbar={ajustes.conectado ? probar : undefined} alAjustes={alAjustes} />
        </div>

        <PieFormulario
          guardando={guardando}
          texto={!envio ? "Guardar plantilla" : cuando ? "Programar" : "Enviar ahora"}
          error={error}
          extra={envio && <button type="submit" value="borrador" disabled={guardando} className="rounded-lg border border-border bg-white px-6 py-2 text-sm font-medium text-foreground disabled:opacity-70">Guardar borrador</button>}
        />
      </form>
    </Ventana>
  );
}

function CamposBloque({ b, articulos, alCambiar }: { b: BloqueCorreo; articulos: ArticuloCorto[]; alCambiar: (x: Partial<BloqueCorreo>) => void }) {
  const [subiendo, setSubiendo] = React.useState(false);
  switch (b.tipo) {
    case "titulo":
      return <input aria-label="Subtítulo" value={b.texto ?? ""} onChange={(e) => alCambiar({ texto: e.target.value })} className={`${CAMPO} font-semibold`} />;
    case "texto":
      return <textarea aria-label="Texto" rows={3} value={b.texto ?? ""} onChange={(e) => alCambiar({ texto: e.target.value })} className={`${CAMPO} pnl-crece`} />;
    case "boton":
      return (
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo rotulo="Qué dice"><input value={b.texto ?? ""} onChange={(e) => alCambiar({ texto: e.target.value })} placeholder="Ver cómo funciona" className={CAMPO} /></Campo>
          <Campo rotulo="A dónde lleva"><input value={b.url ?? ""} onChange={(e) => alCambiar({ url: e.target.value })} inputMode="url" autoCapitalize="none" spellCheck={false} className={CAMPO} /></Campo>
        </div>
      );
    case "articulo": {
      const cual = articulos.find((a) => b.url?.endsWith(`/blog/${a.slug}`));
      return (
        <select
          aria-label="Artículo"
          value={cual?.slug ?? ""}
          onChange={(e) => {
            const a = articulos.find((x) => x.slug === e.target.value);
            alCambiar(a ? { titulo: a.titulo, texto: a.resumen, imagen: a.portada ?? undefined, alt: "", url: `https://voltac.com.co/blog/${a.slug}` } : { titulo: "", texto: "", imagen: undefined, url: "" });
          }}
          className={CAMPO}
        >
          <option value="">Escoge uno</option>
          {b.titulo && !cual && <option value="">{b.titulo}</option>}
          {articulos.map((a) => <option key={a.slug} value={a.slug}>{a.titulo}</option>)}
        </select>
      );
    }
    case "imagen":
      return (
        <div className="space-y-3">
          <label className="correos-foto">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {b.imagen && <img src={b.imagen} alt="" />}
            <span>{subiendo ? <Loader2 size={17} className="animate-spin" /> : <ImagePlus size={17} />} {subiendo ? "Subiendo…" : b.imagen ? "Cambiar la foto" : "Elegir una foto"}</span>
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              disabled={subiendo}
              onChange={async (e) => {
                const foto = e.target.files?.[0];
                e.target.value = "";
                if (!foto) return;
                setSubiendo(true);
                try {
                  alCambiar({ imagen: await subirFoto(foto) });
                } catch (x) {
                  avisar(mensajeDe(x), "mal");
                }
                setSubiendo(false);
              }}
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo rotulo="Qué se ve"><input value={b.alt ?? ""} onChange={(e) => alCambiar({ alt: e.target.value })} placeholder="Muchos correos llegan sin las fotos" className={CAMPO} /></Campo>
            <Campo rotulo="Al tocarla lleva a"><input value={b.url ?? ""} onChange={(e) => alCambiar({ url: e.target.value })} placeholder="Opcional" inputMode="url" autoCapitalize="none" className={CAMPO} /></Campo>
          </div>
        </div>
      );
    case "linea":
      return null;
  }
}

function Quien({ etiquetas, alCambiar, todas, activos, destinos, cuando, alCuando }: { etiquetas: string[]; alCambiar: (e: string[]) => void; todas: string[]; activos: Contacto[]; destinos: number; cuando: string; alCuando: (v: string) => void }) {
  return (
    <div className="space-y-8">
      <fieldset className="correos-grupos">
        <legend className="mb-2 text-sm font-medium">A quién le llega</legend>
        <label><input type="radio" name="quien" checked={!etiquetas.length} onChange={() => alCambiar([])} /> A todos <span>{activos.length}</span></label>
        {todas.map((e) => (
          <label key={e}><input type="checkbox" checked={etiquetas.includes(e)} onChange={(ev) => alCambiar(ev.target.checked ? [...etiquetas, e] : etiquetas.filter((x) => x !== e))} /> {e} <span>{activos.filter((c) => c.etiquetas.includes(e)).length}</span></label>
        ))}
        <p role="status" className="mt-3 text-sm text-muted-foreground">Le llega a <strong className="text-foreground">{cuantos(destinos, "persona", "personas")}</strong>. Quien se dio de baja no cuenta.</p>
      </fieldset>
      <fieldset className="correos-grupos">
        <legend className="mb-2 text-sm font-medium">Cuándo sale</legend>
        <label><input type="radio" name="cuando" checked={!cuando} onChange={() => alCuando("")} /> Apenas lo envíe</label>
        <label><input type="radio" name="cuando" checked={!!cuando} onChange={() => alCuando(manana())} /> En una fecha</label>
        {cuando && <div className="mt-3 max-w-xs"><Campo rotulo="Día y hora de Colombia"><input type="datetime-local" value={cuando} onChange={(e) => alCuando(e.target.value)} className={CAMPO} /></Campo></div>}
      </fieldset>
    </div>
  );
}

/** Mañana a las nueve, en Colombia. */
const manana = () => `${new Date(Date.now() - 5 * 36e5 + 864e5).toISOString().slice(0, 10)}T09:00`;

function Vista({ correo, de, recurso, alProbar, alAjustes }: { correo: Correo; de: Ajustes; recurso: string | null; alProbar?: () => void; alAjustes: () => void }) {
  const lento = React.useDeferredValue(correo);
  const [celular, setCelular] = React.useState(false);
  const { asunto, html } = React.useMemo(() => pintar(lento, { nombre: "Ana", base: "", baja: "#", motivo: recurso ? "Le escribimos porque pidió este documento en voltac.com.co." : "Le escribimos porque nos autorizó a enviarle novedades." }), [lento, recurso]);
  return (
    <div className="correos-mesa__vista">
      <div className="correos-sobre">
        <p><strong>{de.remitente}</strong> {de.correo && <span>{de.correo}</span>}</p>
        <p><strong>{asunto || "Sin asunto"}</strong> <span>{lento.previo}</span></p>
      </div>
      {/* Sin permisos: lo que se ve aquí no puede ejecutar nada ni sacar a nadie del panel. */}
      <iframe title="Así va a llegar" sandbox="" srcDoc={html} data-celular={celular ? "" : undefined} />
      <div className="correos-mesa__pie">
        <button type="button" className="correos-solo-ancho" onClick={() => setCelular(!celular)}>{celular ? "Ver como en computador" : "Ver como en celular"}</button>
        {alProbar ? <button type="button" onClick={alProbar}>Enviarme una prueba</button> : <button type="button" onClick={alAjustes}>Conectar el buzón para probarlo</button>}
      </div>
    </div>
  );
}
