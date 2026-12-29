"use client";

import * as React from "react";
import Image from "next/image";
import { claveYoutube, videoPropio } from "@/lib/articulo/video";

/** El iPhone solo deja sonar un video si arranca dentro del mismo toque; si aun así lo frena, quedan los controles. */
const arranca = (v: HTMLVideoElement | null) => {
  if (v?.paused) v.play().catch(() => {});
};

/** Un video propio o de YouTube. Hasta que alguien lo toque no se descarga nada. */
export function Video({ url, titulo, texto, portada, dura }: { url: string; titulo: string; texto: string; portada?: string; dura?: string }) {
  const [puesto, setPuesto] = React.useState(false);
  const clave = claveYoutube(url);
  const propio = videoPropio(url);
  if (!clave && !propio) return null;
  return (
    <div className="video-nota">
      <div className="video-nota__marco" data-portada={portada ? "" : undefined}>
        {puesto && propio ? (
          <video ref={arranca} src={propio} poster={portada || undefined} aria-label={titulo} controls playsInline />
        ) : puesto ? (
          <iframe src={`https://www.youtube-nocookie.com/embed/${clave}?autoplay=1&rel=0`} title={titulo} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
        ) : (
          <button type="button" onClick={() => setPuesto(true)} aria-label={`Ver el video: ${titulo}`}>
            {portada && <Image src={portada} alt="" fill sizes="(max-width: 1000px) 100vw, 60rem" />}
            <span className="video-nota__ver">
              <svg viewBox="0 0 64 64" aria-hidden="true">
                <path d="M18 10v44l36-22z" fill="currentColor" />
              </svg>
              {portada && <span>Ver el video{dura ? ` (${dura})` : ""}</span>}
            </span>
            {!portada && <span>{titulo}</span>}
          </button>
        )}
      </div>
      {texto && <p className="fuente">{texto}</p>}
    </div>
  );
}
