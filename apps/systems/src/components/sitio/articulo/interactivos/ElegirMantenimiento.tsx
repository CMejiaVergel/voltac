"use client";

import * as React from "react";
import { PREGUNTAS_MANTENIMIENTO, RESPUESTAS_MANTENIMIENTO, queMantenimiento } from "@/lib/articulo/datos";
import "./elegir.css";

const NADA: (boolean | null)[] = [null, null, null];

/** Tres preguntas sobre un equipo y qué mantenimiento le conviene. */
export default function ElegirMantenimiento() {
  const [r, setR] = React.useState(NADA);
  const cual = queMantenimiento(r);
  const falta = cual ? -1 : r.findIndex((x) => x === null);
  const responder = (i: number, si: boolean) => setR(NADA.map((_, j) => (j < i ? r[j] : j === i ? si : null)));

  return (
    <div className="pieza elegir">
      <ol className="pieza__escena">
        {PREGUNTAS_MANTENIMIENTO.map((p, i) => {
          const abierta = r[i] !== null || i === falta;
          return (
            <li key={i} data-abierta={abierta ? "" : undefined}>
              <p id={`elegir-${i}`}>{p}</p>
              <div className="escoge" role="group" aria-labelledby={`elegir-${i}`}>
                {[true, false].map((si) => (
                  <button key={String(si)} type="button" disabled={!abierta} aria-pressed={r[i] === si} onClick={() => responder(i, si)}>
                    {si ? "Sí" : "No"}
                  </button>
                ))}
              </div>
            </li>
          );
        })}
      </ol>
      <div className="pieza__dice elegir__sale" aria-live="polite">
        {cual ? (
          <div key={cual} className="pieza__entra">
            <h4>{RESPUESTAS_MANTENIMIENTO[cual].nombre}</h4>
            <p>{RESPUESTAS_MANTENIMIENTO[cual].texto}</p>
            <button type="button" className="enlace" onClick={() => setR(NADA)}>
              Probar con otro equipo
            </button>
          </div>
        ) : (
          <p className="elegir__espera">{falta === 0 ? "Una bomba, un motor, una banda, un bombillo." : "Siga con la que viene."}</p>
        )}
      </div>
    </div>
  );
}
