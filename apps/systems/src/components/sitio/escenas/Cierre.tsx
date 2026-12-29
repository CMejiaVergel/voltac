import type * as React from "react";
import { FOTOS } from "@/content/imagenes";
import { Contactar } from "../contacto/Contactar";
import { Retrato } from "../Retrato";
import { Escena } from "./Escena";
import "./cierre.css";

/** 5:40 p. m. Se acaba el turno a tiempo. Aquí, y no antes, se pide que escriban. */
export function Cierre() {
  return (
    <Escena id="cierre" className="cierre" tintas="clara">
      <Retrato foto={FOTOS.salida} sizes="(max-aspect-ratio: 11/10) 190vw, max(100vw, 150vh)" className="cierre__foto" />
      <div className="cierre__sombra" aria-hidden="true" />
      <div className="cierre__texto">
        <div data-en="0">
          <h2>Cuéntenos qué necesita controlar.</h2>
          <p>En una conversación de 30 minutos vemos qué módulo le sirve y cuánto cuesta.</p>
        </div>
        <div className="cierre__campo" data-en="0" style={{ "--i": 1 } as React.CSSProperties}>
          <Contactar />
        </div>
      </div>
    </Escena>
  );
}
