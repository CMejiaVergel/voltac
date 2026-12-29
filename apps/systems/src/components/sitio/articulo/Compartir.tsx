"use client";

import * as React from "react";
import { Copiar } from "../contacto/Copiar";

/** Citar, copiar el enlace o mandarlo. En el celular abre el menú de compartir del teléfono. */
export function Compartir({ url, titulo, cita }: { url: string; titulo: string; cita: string }) {
  const [puede, setPuede] = React.useState(false);
  React.useEffect(() => setPuede(typeof navigator.share === "function"), []);
  return (
    <div className="compartir">
      <Copiar texto={url}>Copiar el enlace</Copiar>
      <Copiar texto={cita}>Copiar la cita</Copiar>
      {puede ? (
        <button type="button" className="copiar" onClick={() => navigator.share({ title: titulo, url }).catch(() => {})}>
          Compartir
        </button>
      ) : (
        <>
          <a className="copiar" href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`} target="_blank" rel="noopener noreferrer">
            LinkedIn
          </a>
          <a className="copiar" href={`https://wa.me/?text=${encodeURIComponent(`${titulo} ${url}`)}`} target="_blank" rel="noopener noreferrer">
            WhatsApp
          </a>
        </>
      )}
    </div>
  );
}
