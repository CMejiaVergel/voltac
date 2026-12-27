"use client";

import * as React from "react";
import { claveYoutube } from "@/lib/articulo/bloques";

/** Un video de YouTube. Hasta que alguien lo toque no carga nada de allá. */
export function Video({ url, titulo, texto }: { url: string; titulo: string; texto: string }) {
  const [puesto, setPuesto] = React.useState(false);
  const clave = claveYoutube(url);
  if (!clave) return null;
  return (
    <div className="video-nota">
      <div className="video-nota__marco">
        {puesto ? (
          <iframe src={`https://www.youtube-nocookie.com/embed/${clave}?autoplay=1&rel=0`} title={titulo} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
        ) : (
          <button type="button" onClick={() => setPuesto(true)}>
            <svg viewBox="0 0 64 64" aria-hidden="true">
              <path d="M18 10v44l36-22z" fill="currentColor" />
            </svg>
            <span>{titulo}</span>
          </button>
        )}
      </div>
      {texto && <p className="fuente">{texto}</p>}
    </div>
  );
}
