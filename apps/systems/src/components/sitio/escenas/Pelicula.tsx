"use client";

import * as React from "react";
import { ir } from "../motor/guia";

const VIDEO = "/video/quantycs";
const DURA = "52 segundos";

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
  const termino = React.useRef(false);

  const abrir = () => {
    termino.current = false;
    setParada(window.matchMedia("(max-aspect-ratio: 1/1)").matches);
    setAbierta(true);
    alAbrir();
    caja.current?.showModal();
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

      <dialog ref={caja} className="pelicula" aria-label="Video: qué es Quantycs y cómo funciona" onClose={cerrar}>
        <button type="button" className="pelicula__cerrar" onClick={() => caja.current?.close()}>
          Cerrar
        </button>
        {abierta && (
          <video
            key={archivo}
            ref={video}
            className={parada ? "pelicula__alta" : undefined}
            poster={`${archivo}.jpg`}
            controls
            autoPlay
            playsInline
            preload="auto"
            onEnded={() => {
              termino.current = true;
              caja.current?.close();
            }}
          >
            <source src={`${archivo}.mp4`} type="video/mp4" />
            <track kind="captions" src={`${VIDEO}.vtt`} srcLang="es" label="Español" default />
          </video>
        )}
      </dialog>
    </>
  );
}
