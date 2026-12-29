"use client";

import * as React from "react";
import { T } from "./T";

/** Una lista que el lector va marcando. Se guarda en su navegador: a la planta se va y se vuelve. */
export function Lista({ clave, titulo, cosas }: { clave: string; titulo: string; cosas: { titulo: string; texto: string }[] }) {
  const [hechas, setHechas] = React.useState<number[]>([]);
  const guarda = `voltac:lista:${clave}`;

  React.useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem(guarda) ?? "[]");
      if (Array.isArray(v) && v.length) setHechas(v.filter((i) => i < cosas.length));
    } catch {
      // Sin permiso para guardar, la lista funciona igual mientras la página esté abierta.
    }
  }, [guarda, cosas.length]);

  const poner = (nuevas: number[]) => {
    setHechas(nuevas);
    try {
      localStorage.setItem(guarda, JSON.stringify(nuevas));
    } catch {
      // Lo mismo.
    }
  };

  return (
    <div className="lista-nota">
      <div className="lista-nota__cabeza">
        {titulo && <T como="h3" de={titulo} />}
        <p aria-live="polite">
          {hechas.length} de {cosas.length}
        </p>
      </div>
      <ul>
        {cosas.map((c, i) => (
          <li key={i}>
            <label>
              <input type="checkbox" checked={hechas.includes(i)} onChange={(e) => poner(e.target.checked ? [...hechas, i] : hechas.filter((x) => x !== i))} />
              <span>
                <T como="strong" de={c.titulo} />
                {c.texto && <T de={c.texto} />}
              </span>
            </label>
          </li>
        ))}
      </ul>
      {hechas.length > 0 && (
        <button type="button" onClick={() => poner([])} className="enlace">
          Empezar de nuevo
        </button>
      )}
    </div>
  );
}
