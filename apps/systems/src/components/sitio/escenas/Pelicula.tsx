"use client";

import * as React from "react";
import { flushSync } from "react-dom";
import { ir } from "../motor/guia";

const VIDEO = "/video/quantycs";
const DURA = "54 segundos";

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
  const termino = React.useRef(false);

  const abrir = () => {
    termino.current = false;
    // El video tiene que existir ya: en el iPhone, uno con sonido solo arranca si se le
    // pide dentro del mismo toque.
    flushSync(() => {
      setParada(window.matchMedia("(max-aspect-ratio: 1/1)").matches);
      setFallo(false);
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
  const archivo = parada ? `${VIDEO}-vertical` : VIDEO;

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
        {fallo && <p className="pelicula__fallo">El video no cargó. Revise su conexión y vuelva a intentarlo.</p>}
        {abierta && !fallo && (
          <video
            key={archivo}
            ref={video}
            src={`${archivo}.mp4`}
            poster={`${archivo}.jpg`}
            controls
            playsInline
            preload="auto"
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
