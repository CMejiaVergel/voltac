"use client";

import * as React from "react";
import { CircleAlert, CircleCheck, Loader2, X } from "lucide-react";
import { avisar, mensajeDe } from "@voltac/core/dialogos";
import { verInstante } from "@voltac/core/fechas";
import { CAMPO, Campo, Fallo, PieFormulario, Ventana } from "@voltac/core/piezas";
import { Portada } from "@/components/panel/Portada";
import { BLOQUES, bloqueDe, type Datos } from "@/lib/articulo/bloques";
import { PLANTILLAS } from "@/lib/articulo/plantillas";
import { revisar, type Revision } from "@/lib/articulo/revision";
import { palabras } from "@/lib/articulo/texto";
import { TEMAS, TIPOS, TONOS, temaDe } from "@/lib/articulo/tonos";
import { VISTA_PREVIA, etiquetasDe } from "@/lib/noticias";
import { cn } from "@/lib/utils";
import { guardarNoticia, guardarPrevia } from "./actions";
import { LARGO_RESUMEN, aCampo, conTexto, direccion, estadoDe, type Escrito, type Noticia } from "./comun";
import { FormularioBloque, Paleta } from "./FormularioBloque";
import type { Pedido } from "./NodoBloque";
import { subirFoto } from "./pegado";
import { RichTextEditor } from "./RichTextEditor";

const PARTES = [["escribir", "Escribir"], ["datos", "Portada y datos"], ["revisar", "Revisar"], ["ver", "Ver"]] as const;
type Parte = (typeof PARTES)[number][0];

/** En qué parte del formulario se arregla cada cosa que falta. */
const LUGAR: Record<Revision["donde"], Parte> = { titulo: "escribir", resumen: "escribir", cuerpo: "escribir", descripcion: "datos", portada: "datos", fuentes: "datos", etiquetas: "datos" };

export function Formulario({ noticia: n, etiquetas, alCerrar }: { noticia?: Noticia; etiquetas: string[]; alCerrar: () => void }) {
  const estado = n ? estadoDe(n) : "Borrador";
  const [inicio] = React.useState<Escrito>(() => ({
    titulo: n?.titulo ?? "",
    slug: n?.slug ?? "",
    resumen: n?.resumen ?? "",
    cuerpo: n?.cuerpo ?? "",
    imagen: n?.imagen_portada ?? null,
    portada_alt: n?.portada_alt ?? "",
    tema: n?.tema ?? "",
    tono: n?.tono ?? "",
    tipo: n?.tipo ?? "explicacion",
    descripcion: n?.descripcion ?? "",
    keywords: etiquetasDe(n?.keywords ?? null),
    fuentes: n?.fuentes ?? "",
    fecha: n && estado !== "Borrador" ? aCampo(n.fecha_publicacion) : "",
  }));
  const [f, setF] = React.useState(inicio);
  const [parte, setParte] = React.useState<Parte>("escribir");
  /** Sube cuando el texto cambia por fuera del editor (una plantilla, algo recuperado). */
  const [vuelta, setVuelta] = React.useState(0);
  const [subiendo, setSubiendo] = React.useState(false);
  const [error, setError] = React.useState("");
  const [guardando, setGuardando] = React.useState(false);
  const [bloque, setBloque] = React.useState<Pedido | null>(null);
  const [paleta, setPaleta] = React.useState<((tipo: string, datos: Datos) => void) | null>(null);
  const cuerpo = React.useRef<HTMLDivElement>(null);
  /** Hasta dónde se había bajado en cada parte: al volver a escribir se sigue donde se iba. */
  const alturas = React.useRef<Partial<Record<Parte, number>>>({});
  const cambios = JSON.stringify(f) !== JSON.stringify(inicio);
  const copia = useCopia(`noticia-${n?.id ?? "nueva"}`, f, cambios, inicio);

  const pon = (nuevo: Partial<Escrito>) => setF((x) => ({ ...x, ...nuevo }));
  const alFuturo = !!f.fecha && +new Date(`${f.fecha}:00-05:00`) > Date.now();
  const puntos = React.useMemo(() => revisar({ ...f, hayFoto: !!f.imagen }), [f]);
  const faltan = puntos.filter((p) => !p.bien).length;

  const cerrar = () => {
    copia.borrar();
    alCerrar();
  };
  const pasarA = (otra: Parte) => {
    alturas.current[parte] = cuerpo.current?.scrollTop;
    setParte(otra);
  };
  React.useLayoutEffect(() => {
    cuerpo.current?.scrollTo(0, alturas.current[parte] ?? 0);
  }, [parte]);
  const irA = (donde: Revision["donde"]) => {
    pasarA(LUGAR[donde]);
    window.setTimeout(() => {
      const lugar = cuerpo.current?.querySelector<HTMLElement>(`[data-campo="${donde}"]`);
      lugar?.scrollIntoView({ block: "start", behavior: "smooth" });
      lugar?.querySelector<HTMLElement>("input:not([type=file]), textarea, [contenteditable=true]")?.focus({ preventScroll: true });
    }, 60);
  };

  const guardar = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const publicar = ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value !== "borrador";
    if (!f.titulo.trim()) {
      irA("titulo");
      return setError("Ponle un título.");
    }
    if (publicar && !conTexto(f.cuerpo)) return setError("Para publicarla falta el texto.");
    setGuardando(true);
    setError("");
    try {
      const r = await guardarNoticia(n?.id ?? null, f, publicar);
      if (r.error) throw new Error(r.error);
      avisar(!publicar ? "Guardada como borrador." : alFuturo ? "Programada. Sale sola en esa fecha." : estado === "Publicada" ? "Cambios publicados." : "Publicada en la página.");
      cerrar();
    } catch (e) {
      setError(mensajeDe(e));
      setGuardando(false);
    }
  };

  return (
    <>
      <Ventana
        titulo={n ? "Editar noticia" : "Nueva noticia"}
        detalle={n && (estado === "Publicada" ? "Está en la página: lo que guardes se ve de una vez." : estado === "Programada" ? "Todavía no sale en la página." : "Borrador: solo se ve aquí.")}
        ancho="pnl-hoja--editor max-w-6xl"
        cambios={cambios}
        alCerrar={cerrar}
      >
        <form onSubmit={(e) => void guardar(e)} className="pnl-escribir" noValidate>
          <div className="pnl-escribir__partes">
            <div className="pnl-segmentos flex">
              {PARTES.map(([clave, nombre]) => (
                <button key={clave} type="button" aria-pressed={parte === clave} onClick={() => pasarA(clave)}>
                  {nombre}
                  {clave === "revisar" && <span className="pnl-escribir__cuenta" data-bien={!faltan}>{faltan || "✓"}</span>}
                </button>
              ))}
            </div>
          </div>

          <div ref={cuerpo} className="pnl-escribir__cuerpo">
            {copia.guardada && (
              <div className="pnl-recupera">
                <p>Quedó algo sin guardar el {verInstante(new Date(copia.guardada.cuando).toISOString())}.</p>
                <button
                  type="button"
                  onClick={() => {
                    setF(copia.guardada!.f);
                    setVuelta((v) => v + 1);
                    copia.vista();
                  }}
                >
                  Recuperarlo
                </button>
                <button type="button" onClick={copia.borrar}>Descartarlo</button>
              </div>
            )}

            <div hidden={parte !== "escribir"} className="space-y-6">
              <div data-campo="titulo">
                <Campo rotulo="Título">
                  <input
                    maxLength={200}
                    value={f.titulo}
                    onChange={(e) => pon({ titulo: e.target.value, slug: n || (f.slug && f.slug !== direccion(f.titulo)) ? f.slug : direccion(e.target.value) })}
                    placeholder="Ej.: ¿Qué es una caldera y cómo funciona?"
                    className={`${CAMPO} pnl-titular`}
                  />
                </Campo>
              </div>
              <div data-campo="resumen">
                <Campo rotulo="Respuesta corta">
                  <textarea rows={3} maxLength={LARGO_RESUMEN} value={f.resumen} onChange={(e) => pon({ resumen: e.target.value })} placeholder="Contesta el título en dos o tres frases, como se lo dirías a alguien que no sabe del tema." className={`${CAMPO} pnl-crece`} />
                </Campo>
                <p className="mt-1 text-sm text-muted-foreground">Es lo primero que se lee, y lo que ChatGPT y Google copian para responder. {f.resumen.trim() && `${palabras(f.resumen)} palabras.`}</p>
              </div>
              {!conTexto(f.cuerpo) && (
                <div className="pnl-plantillas">
                  <p className="mb-2 text-sm font-medium">Empezar con</p>
                  <ul>
                    {PLANTILLAS.filter((p) => p.cuerpo).map((p) => (
                      <li key={p.nombre}>
                        <button
                          type="button"
                          onClick={() => {
                            pon({ cuerpo: p.cuerpo, tipo: p.tipo });
                            setVuelta((v) => v + 1);
                          }}
                        >
                          <strong>{p.nombre}</strong>
                          {p.para}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div data-campo="cuerpo">
                <span className="mb-1 block text-sm font-medium">Texto</span>
                <RichTextEditor key={vuelta} content={f.cuerpo} onChange={(cuerpo) => pon({ cuerpo })} alEditar={setBloque} alAgregar={(poner) => setPaleta(() => poner)} />
              </div>
            </div>

            <div hidden={parte !== "datos"} className="grid gap-x-8 gap-y-6 md:grid-cols-2">
              <div className="space-y-6">
                <div data-campo="portada" className="space-y-4">
                  <Portada
                    actual={f.imagen}
                    alQuitar={() => pon({ imagen: null })}
                    alElegir={async (foto) => {
                      setSubiendo(true);
                      try {
                        pon({ imagen: await subirFoto(foto, "portada") });
                      } catch (e) {
                        avisar(mensajeDe(e), "mal");
                      } finally {
                        setSubiendo(false);
                      }
                    }}
                  />
                  {subiendo && <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 size={15} className="animate-spin" /> Subiendo la foto…</p>}
                  <Campo rotulo="Qué se ve en la portada"><input value={f.portada_alt} onChange={(e) => pon({ portada_alt: e.target.value })} placeholder="Ej.: una caldera abierta, con el fuego y los tubos a la vista" className={CAMPO} /></Campo>
                </div>
                <fieldset>
                  <legend className="mb-2 text-sm font-medium">Color con el que abre</legend>
                  <div className="pnl-tonos">
                    {Object.entries(TONOS).map(([clave, t]) => (
                      <label key={clave} style={{ background: t.fondo, color: t.tinta }}>
                        {/* También al tocar el que ya venía marcado: así queda escogido, y no cambia después con el tema. */}
                        <input type="radio" name="tono" value={clave} checked={(f.tono || temaDe(f.tema)?.tono || "sol") === clave} onChange={() => pon({ tono: clave })} onClick={() => pon({ tono: clave })} />
                        {t.nombre}
                      </label>
                    ))}
                  </div>
                </fieldset>
              </div>

              <div className="space-y-6">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Campo rotulo="De qué trata">
                    <select value={f.tema} onChange={(e) => pon({ tema: e.target.value })} className={CAMPO}>
                      <option value="">Escoge uno</option>
                      {Object.entries(TEMAS).map(([clave, t]) => <option key={clave} value={clave}>{t.nombre}</option>)}
                    </select>
                  </Campo>
                  <Campo rotulo="Qué clase de artículo es">
                    <select value={f.tipo} onChange={(e) => pon({ tipo: e.target.value })} className={CAMPO}>
                      {Object.entries(TIPOS).map(([clave, t]) => <option key={clave} value={clave}>{t.nombre}</option>)}
                    </select>
                  </Campo>
                </div>
                <div data-campo="descripcion">
                  <Campo rotulo="Descripción para Google"><textarea rows={2} value={f.descripcion} onChange={(e) => pon({ descripcion: e.target.value })} placeholder="Una frase que invite a entrar." className={`${CAMPO} pnl-crece`} /></Campo>
                  <p className={cn("mt-1 text-sm", f.descripcion.length > 165 ? "font-medium text-orange-700" : "text-muted-foreground")}>{f.descripcion.length} de 165 letras</p>
                </div>
                <div>
                  <Campo rotulo="Dirección en la página"><input value={f.slug} onChange={(e) => pon({ slug: e.target.value })} onBlur={() => setF((x) => ({ ...x, slug: direccion(x.slug) || direccion(x.titulo) }))} className={CAMPO} autoCapitalize="none" spellCheck={false} /></Campo>
                  <p className={cn("mt-1 break-all text-sm", estado === "Publicada" && f.slug !== inicio.slug ? "font-medium text-orange-700" : "text-muted-foreground")}>
                    {estado === "Publicada" && f.slug !== inicio.slug ? "Los enlaces que ya compartiste van a dejar de abrir." : `voltac.com.co/noticias/${direccion(f.slug) || "…"}`}
                  </p>
                </div>
                <div data-campo="etiquetas"><Etiquetas puestas={f.keywords} usadas={etiquetas} alCambiar={(keywords) => pon({ keywords })} /></div>
                <div data-campo="fuentes">
                  <Campo rotulo="Fuentes"><textarea rows={3} value={f.fuentes} onChange={(e) => pon({ fuentes: e.target.value })} placeholder="[Resolución 1857 de 2024](https://…), Ministerio del Trabajo" className={`${CAMPO} pnl-crece`} /></Campo>
                  <p className="mt-1 text-sm text-muted-foreground">Una por renglón. Con enlace: [texto](https://…).</p>
                </div>
                <div>
                  <Campo rotulo="Cuándo sale"><input type="datetime-local" value={f.fecha} onChange={(e) => pon({ fecha: e.target.value })} className={CAMPO} /></Campo>
                  <p className="mt-1 text-sm text-muted-foreground">{alFuturo ? "Queda programada y sale sola a esa hora." : "Vacío: sale apenas la publiques. Con una fecha futura, queda programada."}</p>
                </div>
              </div>
            </div>

            {parte === "revisar" && <Revisar f={f} puntos={puntos} irA={irA} />}
            {parte === "ver" && <Ver f={f} />}
          </div>

          <PieFormulario
            guardando={guardando || subiendo}
            texto={alFuturo ? "Programar" : estado === "Publicada" ? "Guardar cambios" : "Publicar"}
            error={error}
            extra={<button type="submit" value="borrador" disabled={guardando || subiendo} className="rounded-lg border border-border bg-white px-6 py-2 text-sm font-medium text-foreground disabled:opacity-70">{estado === "Borrador" ? "Guardar borrador" : "Pasar a borrador"}</button>}
          />
        </form>
      </Ventana>

      {/* Fuera del formulario: una ventana dentro de otra enviaría las dos al guardar. */}
      {paleta && (
        <Paleta
          alCerrar={() => setPaleta(null)}
          alElegir={(tipo) => {
            const datos = bloqueDe(tipo)!.nuevo();
            const poner = paleta;
            setPaleta(null);
            if (tipo === "quantycs" && f.tema) datos.modulo = f.tema;
            setBloque({ tipo, datos, nuevo: true, guardar: (d) => poner(tipo as keyof typeof BLOQUES, d) });
          }}
        />
      )}
      {bloque && <FormularioBloque pedido={bloque} alCerrar={() => setBloque(null)} />}
    </>
  );
}

/**
 * Lo que se va escribiendo queda copiado en el navegador. Un celular cierra la página cuando le
 * falta memoria, y con ella se iba el artículo entero.
 */
function useCopia(clave: string, f: Escrito, cambios: boolean, inicio: Escrito) {
  const [guardada, setGuardada] = React.useState<{ f: Escrito; cuando: number } | null>(null);
  React.useEffect(() => {
    try {
      const g = JSON.parse(localStorage.getItem(clave) ?? "null");
      if (g?.f && JSON.stringify({ ...inicio, ...g.f }) !== JSON.stringify(inicio)) setGuardada({ f: { ...inicio, ...g.f }, cuando: g.cuando });
    } catch {
      localStorage.removeItem(clave);
    }
  }, [clave, inicio]);
  React.useEffect(() => {
    if (!cambios) return;
    const t = window.setTimeout(() => {
      try {
        localStorage.setItem(clave, JSON.stringify({ f, cuando: Date.now() }));
      } catch {
        // Sin espacio en el navegador se sigue escribiendo igual.
      }
    }, 900);
    return () => window.clearTimeout(t);
  }, [clave, f, cambios]);
  return {
    guardada,
    vista: () => setGuardada(null),
    borrar: () => {
      localStorage.removeItem(clave);
      setGuardada(null);
    },
  };
}

function Etiquetas({ puestas, usadas, alCambiar }: { puestas: string[]; usadas: string[]; alCambiar: (e: string[]) => void }) {
  const [nueva, setNueva] = React.useState("");
  const lista = React.useId();
  const agregar = () => {
    const e = nueva.trim();
    if (e && !puestas.includes(e)) alCambiar([...puestas, e]);
    setNueva("");
  };
  return (
    <div>
      <Campo rotulo="Etiquetas">
        <span className="flex gap-2">
          <input
            list={lista}
            value={nueva}
            onChange={(e) => setNueva(e.target.value)}
            onBlur={agregar}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault();
              agregar();
            }}
            placeholder="Escribe una"
            className={CAMPO}
          />
          <button type="button" onClick={agregar} disabled={!nueva.trim()} className="shrink-0 rounded-lg border border-border px-4 text-sm font-semibold text-foreground disabled:opacity-50">Agregar</button>
        </span>
      </Campo>
      <datalist id={lista}>{usadas.filter((t) => !puestas.includes(t)).map((t) => <option key={t} value={t} />)}</datalist>
      {puestas.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2">
          {puestas.map((k) => (
            <li key={k} className="flex items-center rounded-full bg-secondary/10 pl-3 text-sm text-foreground">
              {k}
              <button type="button" aria-label={`Quitar ${k}`} onClick={() => alCambiar(puestas.filter((x) => x !== k))} className="grid h-9 w-9 place-items-center"><X size={14} /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Revisar({ f, puntos, irA }: { f: Escrito; puntos: Revision[]; irA: (donde: Revision["donde"]) => void }) {
  const faltan = puntos.filter((p) => !p.bien);
  return (
    <div className="grid gap-x-10 gap-y-8 md:grid-cols-2">
      <section>
        <h4 className="mb-3 text-lg font-semibold">{faltan.length === 0 ? "Está listo para que lo encuentren" : faltan.length === 1 ? "Falta una cosa" : `Faltan ${faltan.length} cosas`}</h4>
        <p className="mb-4 text-sm text-muted-foreground">Ninguna impide publicar, salvo los bloques sin terminar. Son las que hacen que Google y los asistentes de IA muestren y citen un artículo.</p>
        <ul className="pnl-revision">
          {[...faltan, ...puntos.filter((p) => p.bien)].map((p) => (
            <li key={p.que} data-bien={p.bien}>
              {p.bien ? <CircleCheck size={20} aria-label="Está" /> : <CircleAlert size={20} aria-label="Falta" />}
              <span>
                <strong>{p.que}</strong>
                {!p.bien && p.como}
              </span>
              {!p.bien && <button type="button" onClick={() => irA(p.donde)}>Ir</button>}
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h4 className="mb-3 text-lg font-semibold">Así saldría en Google</h4>
        <div className="pnl-google">
          <span>voltac.com.co › noticias › {f.slug || "…"}</span>
          <strong>{f.titulo || "Título del artículo"}</strong>
          <p>{f.descripcion || f.resumen || "Aquí sale la descripción."}</p>
        </div>
        <h4 className="mb-3 mt-8 text-lg font-semibold">Así respondería un asistente de IA</h4>
        <div className="pnl-google pnl-google--ia">
          <strong>{f.titulo || "Título del artículo"}</strong>
          <p>{f.resumen || "Copia la respuesta corta. Si no hay, arma una con lo que encuentre."}</p>
          <span>Fuente: voltac.com.co</span>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">Son ejemplos: cada buscador decide qué muestra.</p>
      </section>
    </div>
  );
}

/** Lo que se está escribiendo, ya puesto en la página. No guarda nada en la noticia. */
function Ver({ f }: { f: Escrito }) {
  const [pc, setPc] = React.useState(() => window.innerWidth > 1000);
  const [lista, setLista] = React.useState(false);
  const [error, setError] = React.useState("");
  const [escala, setEscala] = React.useState(1);
  const marco = React.useRef<HTMLDivElement>(null);
  const [alAbrir] = React.useState(f);

  React.useEffect(() => {
    let vivo = true;
    guardarPrevia(alAbrir)
      .then((r) => vivo && (r.error ? setError(r.error) : setLista(true)))
      .catch((e) => vivo && setError(mensajeDe(e)));
    return () => void (vivo = false);
  }, [alAbrir]);

  React.useEffect(() => {
    const medir = new ResizeObserver(([m]) => setEscala(m.contentRect.width / 1440));
    medir.observe(marco.current!);
    return () => medir.disconnect();
  }, []);

  return (
    <div className="pnl-ver" data-pc={pc ? "" : undefined}>
      <div className="pnl-segmentos pnl-solo-ancho flex">
        <button type="button" aria-pressed={pc} onClick={() => setPc(true)}>Computador</button>
        <button type="button" aria-pressed={!pc} onClick={() => setPc(false)}>Celular</button>
      </div>
      {error && <Fallo texto={error} />}
      <div ref={marco} className="pnl-ver__marco">
        {lista && <iframe src={`/noticias/${VISTA_PREVIA}`} title="Así va a quedar" style={pc ? { width: 1440, height: `${100 / escala}%`, transform: `scale(${escala})` } : undefined} />}
      </div>
    </div>
  );
}
