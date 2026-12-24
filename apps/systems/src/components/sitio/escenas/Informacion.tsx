import type * as React from "react";
import { PROMISES } from "@/content/services";
import { Escena } from "./Escena";
import "./informacion.css";

/** 4:10 p. m. Lo que cualquiera pregunta antes de mostrar un plano. Es solo letra y el color de la tarde. */
export function Informacion() {
  return (
    <Escena id="informacion" className="reserva" tintas="oscura">
      <div className="reserva__todo">
        <h2 className="reserva__frase" data-en="0" data-desde="0.2">
          Su información es suya.
        </h2>
        <ul className="reserva__promesas">
          {PROMISES.map((p, i) => (
            <li key={p} data-en="0" style={{ "--i": i * 2 + 5 } as React.CSSProperties}>
              {p}
            </li>
          ))}
        </ul>
      </div>
    </Escena>
  );
}
