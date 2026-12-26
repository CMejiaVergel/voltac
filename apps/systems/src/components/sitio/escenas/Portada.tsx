"use client";

import * as React from "react";
import { FOTOS, juego, type Foto } from "@/content/imagenes";
import { PORTAFOLIO, solucion } from "@/content/portafolio";
import { HEADLINE, TAGLINE } from "@/content/services";
import { parte } from "../motor/cuadro";
import { refrescarTinta, seguirEscena, useAqui } from "../motor/guia";
import { hayMovimiento } from "../motor/modo";
import { MarcaQuantycs } from "../vistazos/MarcaQuantycs";
import { VistaMantenimiento } from "../vistazos/VistaMantenimiento";
import { VistaPlanta } from "../vistazos/VistaPlanta";
import { VistaProyectos } from "../vistazos/VistaProyectos";
import { VistaTools } from "../vistazos/VistaTools";
import type { PropsVista } from "../vistazos/Ventana";
import { Escena } from "./Escena";
import { Pelicula } from "./Pelicula";
import "./portada.css";

interface Lugar {
  clave: string;
  foto: Foto;
  /** La misma foto recortada a lo alto, para el celular y para su franja. */
  alta: string;
  Vista: (p: PropsVista) => React.ReactNode;
  /** El momento de la pantalla que mejor contesta la pregunta. */
  paso: number;
}

/** Cuatro sitios de trabajo y la misma pantalla en la mano. */
const LUGARES: Lugar[] = [
  { clave: "herramientas", foto: FOTOS.bodega, alta: "/sitio/bodega/alta", Vista: VistaTools, paso: 2 },
  { clave: "mantenimiento", foto: FOTOS.taller, alta: "/sitio/taller/alta", Vista: VistaMantenimiento, paso: 1 },
  { clave: "planta", foto: FOTOS.tubo, alta: "/sitio/tubo/alta", Vista: VistaPlanta, paso: 1 },
  { clave: "obras", foto: FOTOS.obra, alta: "/sitio/obra/alta", Vista: VistaProyectos, paso: 2 },
];
const CADA = 5200;
const VUELTAS = 2;
const FRASE = HEADLINE.map((r) => r.texto).join(" ");
const APARTE = PORTAFOLIO.find((e) => !e.servicio.product)!;

function FotoDeLugar({ lugar, prioridad, sizes }: { lugar: Lugar; prioridad: boolean; sizes: string }) {
  const alta = (tipo: string) => [600, 1100].map((w) => `${lugar.alta}-${w}.${tipo} ${w}w`).join(", ");
  return (
    <picture className="afiche__foto">
      <source media="(max-aspect-ratio: 11/10)" type="image/avif" srcSet={alta("avif")} sizes="100vw" />
      <source type="image/avif" srcSet={juego(lugar.foto, "avif")} sizes={sizes} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`${lugar.foto.base}-${lugar.foto.anchos[0]}.webp`}
        width={lugar.foto.ancho}
        height={lugar.foto.alto}
        alt=""
        decoding="async"
        loading={prioridad ? "eager" : "lazy"}
        fetchPriority={prioridad ? "high" : "auto"}
      />
    </picture>
  );
}

/** Lo que contesta el programa, en un solo renglón. */
const CONTESTA: Record<string, React.ReactNode> = {
  herramientas: (
    <>
      <span className="chapa">0147</span> <strong>La tiene Luis R.</strong> <span>Frente norte</span>
    </>
  ),
  mantenimiento: (
    <>
      <span className="chapa">Motor 3</span> <strong>Hoy, 10:20&nbsp;a.&nbsp;m.</strong> <span>Lo revisó Marta P.</span>
    </>
  ),
  planta: (
    <>
      <span className="chapa">V-204</span> <strong>De compuerta, 6&nbsp;pulgadas</strong> <span>Plano 014, hoja 2</span>
    </>
  ),
  obras: (
    <>
      <span className="chapa">72&nbsp;%</span> <strong>Va 7 días atrasada</strong> <span>Por lluvia y material</span>
    </>
  ),
};

/**
 * Qué es Quantycs, en una pantalla: la misma tableta en cuatro sitios de trabajo.
 *
 * Cada sitio es un afiche completo, con la frase ya escrita y su palabra en letra
 * ancha. Al cambiar, el afiche nuevo se destapa de izquierda a derecha: primero
 * cambia la palabra, luego lo de atrás. La mano y la tableta no se mueven.
 */
export function Portada() {
  const escena = React.useRef<HTMLElement>(null);
  const tableta = React.useRef<HTMLDivElement>(null);
  const suite = React.useRef<HTMLDivElement>(null);
  const [cual, setCual] = React.useState(0);
  const [previo, setPrevio] = React.useState<number | null>(null);
  const [solo, setSolo] = React.useState(true);
  const [viendo, setViendo] = React.useState(false);
  /** Los afiches de atrás se arman cuando la página ya está en pie. */
  const [armada, setArmada] = React.useState(false);
  const cambios = React.useRef(0);
  const aqui = useAqui("portada", 0);
  const corre = aqui && solo && !viendo && armada;

  React.useEffect(refrescarTinta, [cual]);

  React.useEffect(() => {
    const t = window.setTimeout(() => setArmada(true), 900);
    return () => window.clearTimeout(t);
  }, []);

  const pasar = React.useCallback(
    (i: number) => {
      if (i === cual) return;
      setPrevio(hayMovimiento() ? cual : null);
      setCual(i);
    },
    [cual],
  );
  const escoger = (i: number) => {
    setArmada(true);
    setSolo(false);
    pasar(i);
  };

  React.useEffect(() => {
    if (!corre || !hayMovimiento()) return;
    const t = window.setTimeout(() => {
      if (document.hidden) return;
      cambios.current += 1;
      pasar((cual + 1) % LUGARES.length);
      if (cambios.current >= LUGARES.length * VUELTAS) setSolo(false);
    }, CADA);
    return () => window.clearTimeout(t);
  }, [corre, cual, pasar]);

  /* La tableta baja y los cuatro sitios suben, uno tras otro, hasta quedar lado a lado. */
  React.useEffect(() => {
    const seccion = escena.current;
    const t = tableta.current;
    const s = suite.current;
    if (!seccion || !t || !s) return;
    const franjas = [...s.querySelectorAll<HTMLElement>("[data-sube]")];
    const titulo = s.querySelector<HTMLElement>(".suite__titulo");
    return seguirEscena(seccion, (a) => {
      if (!a.visible) return;
      const p = Math.max(0, a.paso);
      t.style.transform = `translate3d(0, ${(parte(p, 0, 0.72) * 112).toFixed(2)}svh, 0)`;
      franjas.forEach((f, i) => {
        const e = parte(p, 0.08 + i * 0.07, 0.68 + i * 0.07);
        f.style.transform = e < 1 ? `translate3d(0, calc(var(--espera) * ${(1 - e).toFixed(4)}), 0)` : "none";
      });
      // El título se destapa en su sitio: si bajara, sus letras cruzarían el logo.
      if (titulo) titulo.style.clipPath = `inset(0 0 ${((1 - parte(p, 0.36, 0.94)) * 100).toFixed(2)}% 0)`;
    });
  }, []);

  return (
    <Escena ref={escena} id="portada" className="frente" tintas={cual === 0 || cual === 3 ? "oscura oscura" : "clara oscura"}>
      <h1 className="solo-lector">{FRASE}</h1>
      <p className="solo-lector">{TAGLINE}</p>

      <div className="frente__afiches" aria-hidden="true">
        {LUGARES.map((l, i) => {
          if (i && !armada) return null;
          const estado = i === cual ? (previo === null ? "si" : "entra") : i === previo ? "queda" : "no";
          return (
            <div
              key={l.clave}
              className="afiche"
              data-modulo={l.clave}
              data-ve={estado}
              onAnimationEnd={(e) => {
                if (e.target === e.currentTarget && i === cual) setPrevio(null);
              }}
            >
              <div className="afiche__dentro">
                <FotoDeLugar lugar={l} prioridad={!i} sizes="75vw" />
                <div className="afiche__tinta" />
                <div className="afiche__texto">
                  <p className="afiche__frase">
                    {HEADLINE.map((r) => {
                      const n = LUGARES.findIndex((x) => x.clave === r.clave);
                      return (
                        <span key={r.texto} className={n === i ? "ancha" : undefined} data-clave={r.clave} onClick={n < 0 ? undefined : () => escoger(n)}>
                          {r.texto}
                        </span>
                      );
                    })}
                  </p>
                  <p className="afiche__bajada">{TAGLINE}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div ref={tableta} className="frente__tableta" data-mueve aria-hidden="true">
        <div className="tableta">
          <picture className="tableta__mano">
            <source type="image/avif" srcSet="/sitio/mano/mano-420.avif 420w, /sitio/mano/mano-820.avif 820w" sizes="(max-aspect-ratio: 11/10) 58vw, 30vw" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/sitio/mano/mano-820.webp" width={616} height={859} alt="" decoding="async" fetchPriority="high" />
          </picture>
          <div className="tableta__marco" />
          <div className="tableta__pantalla">
            {LUGARES.map((l, i) =>
              i && !armada ? null : (
                <div key={l.clave} className="tableta__vista" data-ve={i === cual ? "si" : "no"} inert>
                  <l.Vista paso={i === cual ? l.paso : -1} />
                </div>
              ),
            )}
          </div>
        </div>
      </div>

      <div className="frente__accion" data-en="0" data-desde="0" data-ve="si">
        <Pelicula alAbrir={() => setViendo(true)} alCerrar={() => setViendo(false)} />
      </div>

      <div
        className="frente__barra"
        data-en="0"
        data-desde="0"
        data-ve="si"
        data-propio
        data-cual={LUGARES[cual].clave}
        role="group"
        aria-label="Módulos de Quantycs"
        style={{ "--cada": `${CADA}ms` } as React.CSSProperties}
      >
        {LUGARES.map((l, i) => (
          <button key={l.clave} type="button" aria-pressed={i === cual} data-corre={i === cual && corre ? "" : undefined} onClick={() => escoger(i)}>
            <span>{solucion(l.clave).product}</span>
          </button>
        ))}
        <button type="button" className="frente__pausa" aria-label={solo ? "Detener el cambio de módulos" : "Seguir mostrando los módulos"} onClick={() => setSolo((x) => (cambios.current = 0, !x))}>
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d={solo ? "M5 3h3.6v14H5zM11.4 3H15v14h-3.6z" : "M5 2.5v15L17 10z"} fill="currentColor" />
          </svg>
        </button>
      </div>

      <div ref={suite} className="suite" id="preguntas" data-en="1" data-desde="0" data-propio>
        <div className="suite__titulo" data-mueve>
          <h2>¿Cuál de estas preguntas oye todos los días?</h2>
          <p>Escoja la suya y le mostramos cómo se responde.</p>
        </div>
        <ol className="suite__franjas">
          {LUGARES.map((l) => {
            const s = solucion(l.clave);
            return (
              <li key={l.clave} className="franja" data-modulo={l.clave} data-sube data-mueve>
                <a href={`#${l.clave}`} data-tema={l.clave}>
                  <picture className="franja__foto">
                    <source type="image/avif" srcSet={`${l.alta}-600.avif 600w, ${l.alta}-1100.avif 1100w`} sizes="(max-width: 900px) 44vw, 25vw" />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`${l.alta}-600.webp`} width={600} height={833} alt="" loading="lazy" decoding="async" />
                  </picture>
                  <span className="franja__texto">
                    <strong className="franja__pregunta">{s.shortQuestion}</strong>
                    <MarcaQuantycs modulo={s.product} />
                    <span className="franja__que">{s.title}</span>
                  </span>
                  <span className="franja__contesta">{CONTESTA[l.clave]}</span>
                </a>
              </li>
            );
          })}
          <li className="franja franja--aparte" data-sube data-mueve>
            <a href={`#${APARTE.clave}`} data-tema={APARTE.clave}>
              <strong className="franja__pregunta">{APARTE.servicio.shortQuestion}</strong>
              <span className="franja__que">{APARTE.servicio.answer}</span>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M3 12h17M12.5 4.5 20 12l-7.5 7.5" fill="none" stroke="currentColor" strokeWidth="2.4" />
              </svg>
            </a>
          </li>
        </ol>
      </div>
    </Escena>
  );
}
