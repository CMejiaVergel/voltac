import * as React from "react";
import { estirar } from "./estirar";

/** Tamaño de la letra: 8,5 % del ancho de la columna (igual que en sectores.css). */
const TAMANO = 0.085;
const AIRE = -0.03;

/**
 * Cartel de imprenta: todos los nombres llenan el mismo ancho, cada uno con la
 * letra más angosta o más ancha según lo largo que sea.
 */
export function Cartel({ lineas }: { lineas: { nombre: string; texto: string }[] }) {
  return (
    <ul className="cartel">
      {lineas.map((l) => {
        // La última letra también lleva el aire negativo: se compensa para que llegue al borde.
        const { ancho, tamano } = estirar(l.nombre, 1 / TAMANO + AIRE, AIRE);
        return (
          <li key={l.nombre}>
            <h3>
              <span style={{ "--ancho": `${ancho.toFixed(1)}%`, "--tamano": tamano.toFixed(3) } as React.CSSProperties}>{l.nombre}</span>
            </h3>
            <p>{l.texto}</p>
          </li>
        );
      })}
    </ul>
  );
}
