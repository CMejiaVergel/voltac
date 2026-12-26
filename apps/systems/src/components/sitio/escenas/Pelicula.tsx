"use client";

import * as React from "react";
import { flushSync } from "react-dom";
import { ir } from "../motor/guia";

const VIDEO = "/video/quantycs";
const DURA = "54 segundos";
/**
 * Las voces: la misma imagen con otra narración. Con una sola no hay qué escoger y el botón
 * no sale. Con dos, cada visita empieza con una al azar y la persona puede cambiarla:
 *   [{ nombre: "Mujer", archivo: "-mujer" }, { nombre: "Hombre", archivo: "-hombre" }]
 */
const VOCES = [{ nombre: "Mujer", archivo: "" }];

/** El cuadro que se está viendo: queda puesto mientras carga la otra voz, para que no parpadee. */
function cuadro(v: HTMLVideoElement) {
  if (v.readyState < 2) return undefined;
  const c = document.createElement("canvas");
  c.width = v.videoWidth;
  c.height = v.videoHeight;
  c.getContext("2d")?.drawImage(v, 0, 0);
  return c.toDataURL("image/jpeg", 0.85);
}

/**
 * El video de la portada: qué es Quantycs y cómo funciona.
 *
 * No se baja nada hasta que alguien lo pide. Al terminar no saca a la persona de la
 * página: la deja en las preguntas, para que escoja la suya.
 */
export function Pelicula({ alAbrir, alCerrar }: { alAbrir: () => void; alCerrar: () => void }) {
  const caja = React.useRef<HTMLDialogElement>(null);
  const video = React.useRef<HTMLVideoElement>(null);
  const [abierta, setAbierta] = React.useState(false);
  const [parada, setParada] = React.useState(false);
  const [fallo, setFallo] = React.useState(false);
  const [voz, setVoz] = React.useState<number>();
  const [fondo, setFondo] = React.useState<string>();
  const termino = React.useRef(false);
  /** Dónde iba el video cuando se cambió la voz. */
  const iba = React.useRef<number>(undefined);

  const abrir = () => {
    termino.current = false;
    iba.current = undefined;
    const toca = voz ?? Math.floor(Math.random() * VOCES.length);
    // El video tiene que existir ya: en el iPhone, uno con sonido solo arranca si se le
    // pide dentro del mismo toque.
    flushSync(() => {
      setParada(window.matchMedia("(max-aspect-ratio: 1/1)").matches);
      setFallo(false);
      setFondo(undefined);
      setVoz(toca);
      setAbierta(true);
    });
    alAbrir();
    caja.current?.showModal();
    void video.current?.play().catch(() => {});
  };
  const cerrar = () => {
    video.current?.pause();
    setAbierta(false);
    alCerrar();
    if (termino.current) ir({ escena: "portada", k: 1 });
  };
  const cambiar = (otra: number) => {
    const v = video.current;
    if (!v || otra === voz) return;
    iba.current ??= v.currentTime;
    const corria = !v.paused;
    flushSync(() => {
      setFondo(cuadro(v));
      setVoz(otra);
    });
    // En el mismo toque y con el mismo elemento: así el iPhone lo deja seguir con sonido.
    if (corria) void v.play().catch(() => {});
  };
  const forma = parada ? "-vertical" : "";

  return (
    <>
      <button type="button" className="ver" onClick={abrir} aria-haspopup="dialog">
        <span className="ver__icono" aria-hidden="true">
          <svg viewBox="0 0 20 20">
            <path d="M4.5 2v16L18 10z" fill="currentColor" />
          </svg>
        </span>
        <span>
          <strong>Vea cómo funciona</strong> <span>Video de {DURA}</span>
        </span>
      </button>

      <dialog
        ref={caja}
        className="pelicula"
        data-parada={parada || undefined}
        aria-label="Video: qué es Quantycs y cómo funciona"
        onClose={cerrar}
      >
        <button type="button" className="pelicula__cerrar" onClick={() => caja.current?.close()}>
          Cerrar
        </button>
        {VOCES.length > 1 && !fallo && (
          <div className="pelicula__voz" role="group" aria-label="Voz del video">
            <span aria-hidden="true">Voz</span>
            {VOCES.map((v, n) => (
              <button key={v.nombre} type="button" aria-pressed={n === voz} onClick={() => cambiar(n)}>
                {v.nombre}
              </button>
            ))}
          </div>
        )}
        {fallo && <p className="pelicula__fallo">El video no cargó. Revise su conexión y vuelva a intentarlo.</p>}
        {abierta && !fallo && (
          <video
            ref={video}
            src={`${VIDEO}${VOCES[voz ?? 0].archivo}${forma}.mp4`}
            poster={fondo ?? `${VIDEO}${forma}.jpg`}
            controls
            playsInline
            preload="auto"
            onLoadedMetadata={(e) => {
              if (iba.current !== undefined) e.currentTarget.currentTime = iba.current;
              iba.current = undefined;
            }}
            onError={() => setFallo(true)}
            onEnded={() => {
              termino.current = true;
              caja.current?.close();
            }}
          >
            <track kind="captions" src={`${VIDEO}.vtt`} srcLang="es" label="Español" />
          </video>
        )}
      </dialog>
    </>
  );
}
