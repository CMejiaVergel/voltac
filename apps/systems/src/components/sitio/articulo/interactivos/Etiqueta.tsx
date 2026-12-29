"use client";

import * as React from "react";
import { ETIQUETAS, leerEtiqueta } from "@/lib/articulo/datos";
import "./etiqueta.css";

/** Una etiqueta de instrumento, letra por letra. */
export default function Etiqueta() {
  const [etiqueta, setEtiqueta] = React.useState(ETIQUETAS[0]);
  const id = React.useId();
  const partes = leerEtiqueta(etiqueta);
  const numero = /\d+[A-Z]?/i.exec(etiqueta)?.[0];
  return (
    <div className="instrumento">
      <label htmlFor={id} className="instrumento__chapa">
        <span className="solo-lector">Escriba la etiqueta de un instrumento</span>
        <input id={id} value={etiqueta} maxLength={9} spellCheck={false} autoComplete="off" autoCapitalize="characters" onChange={(e) => setEtiqueta(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ""))} />
      </label>

      <div className="instrumento__dice" aria-live="polite">
        {partes ? (
          <ol key={etiqueta}>
            {partes.map((p, i) => (
              <li key={i} className="pieza__entra" style={{ animationDelay: `${i * 70}ms` }}>
                <b>{p.letra}</b>
                <span>{p.dice}</span>
              </li>
            ))}
            {numero && (
              <li className="pieza__entra" style={{ animationDelay: `${partes.length * 70}ms` }}>
                <b>{numero}</b>
                <span>es su número</span>
              </li>
            )}
          </ol>
        ) : (
          <p className="instrumento__no">{etiqueta ? "Esas letras no van juntas en la norma. Revise la etiqueta o pruebe con una de estas." : "Escriba una etiqueta o escoja una de estas."}</p>
        )}
      </div>

      <div className="escoge" role="group" aria-label="Etiquetas de ejemplo">
        {ETIQUETAS.map((e) => (
          <button key={e} type="button" aria-pressed={e === etiqueta} onClick={() => setEtiqueta(e)}>
            {e}
          </button>
        ))}
      </div>
    </div>
  );
}
