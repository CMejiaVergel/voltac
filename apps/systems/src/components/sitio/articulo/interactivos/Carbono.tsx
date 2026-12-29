"use client";

import * as React from "react";
import { CARBONO } from "@/lib/articulo/datos";
import { Desliza, miles } from "./comun";
import "./carbono.css";

/* Una planta inventada, en toneladas al año. */
const EJEMPLO: Record<string, { rotulo: string; valor: number; max: number; paso: number; unidad: string }> = {
  directas: { rotulo: "Emisiones directas", valor: 4_200, max: 12_000, paso: 100, unidad: "t de CO₂" },
  electricidad: { rotulo: "Emisiones de la energía", valor: 1_100, max: 12_000, paso: 100, unidad: "t de CO₂" },
  materiales: { rotulo: "Emisiones de los materiales", valor: 6_900, max: 12_000, paso: 100, unidad: "t de CO₂" },
  produccion: { rotulo: "Toneladas que hizo", valor: 6_000, max: 20_000, paso: 100, unidad: "t" },
};
const SUMAN = ["directas", "electricidad", "materiales"];

/** De dónde sale la cifra de carbono de un producto. */
export default function Carbono() {
  const [v, setV] = React.useState(() => Object.fromEntries(Object.entries(EJEMPLO).map(([k, e]) => [k, e.valor])));
  const [ve, setVe] = React.useState(CARBONO[0].clave);
  const punto = CARBONO.find((c) => c.clave === ve)!;
  const suma = SUMAN.reduce((s, k) => s + v[k], 0);
  const cifra = suma / Math.max(1, v.produccion);
  const e = EJEMPLO[ve];

  return (
    <div className="carbono">
      <div className="carbono__cuenta">
        <div className="carbono__suma">
          {CARBONO.filter((c) => SUMAN.includes(c.clave)).map((c) => (
            <button key={c.clave} type="button" data-de={c.clave} aria-pressed={ve === c.clave} style={{ flexGrow: Math.max(0.02, v[c.clave] / suma) }} onClick={() => setVe(c.clave)}>
              <span>{c.nombre}</span>
              <b>{miles(v[c.clave])} t</b>
            </button>
          ))}
        </div>
        <button type="button" className="carbono__entre" aria-pressed={ve === "produccion"} onClick={() => setVe("produccion")}>
          <span>Dividido entre las toneladas que hizo</span>
          <b>{miles(v.produccion)} t</b>
        </button>
        <p className="carbono__cifra" aria-live="polite">
          <b>{miles(cifra, 2)}</b>
          <span>toneladas de CO₂ por cada tonelada de producto. Ejemplo inventado.</span>
        </p>
        <button type="button" className="carbono__menos" aria-pressed={ve === "pagado"} onClick={() => setVe("pagado")}>
          <span>Lo que ya pagó se puede descontar</span>
        </button>
      </div>
      <div className="carbono__dice">
        <div key={ve} className="pieza__entra">
          <h4>{punto.nombre}</h4>
          <p>{punto.texto}</p>
        </div>
        {e && <Desliza key={`d-${ve}`} rotulo={e.rotulo} valor={v[ve]} dice={`${miles(v[ve])} ${e.unidad}`} min={ve === "produccion" ? 500 : 0} max={e.max} paso={e.paso} cambiar={(n) => setV({ ...v, [ve]: n })} />}
      </div>
    </div>
  );
}
