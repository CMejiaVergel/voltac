"use client";

import * as React from "react";
import { CORRIENTES, PLANTAS } from "@/lib/articulo/datos";
import type { P3 } from "../../motor/mallas";
import { Partes } from "./comun";
import { Escenario, useModelo, type Toma } from "./modelo";
import "./parque.css";

const REPOSO: Toma = { lado: 0.5, frente: 0.62 };
const CONTORNO: P3[] = [[-4.7, 0, 2.9], [4.7, 0, 2.9], [4.7, 0, -2.9], [-4.7, 0, -2.9], [-1.1, 2.1, -2.2], [1.7, 2, -2]];
/** El techo de cada planta: ahí va su nombre. */
const TECHO: Record<string, P3> = { energia: [-1.7, 1.3, -1.6], cemento: [2.6, 1.55, -1.9], alimentos: [0.5, 0.95, 1.7], agua: [-2.7, 0.55, 1.6], abonos: [3.5, 0.75, 1.8] };
const TODAS = [{ clave: "", nombre: "Todo" }, ...CORRIENTES];
const CORTO: Record<string, string> = { energia: "Energía", cemento: "Cementera", alimentos: "Alimentos", agua: "Agua", abonos: "Abonos" };

/** Cinco plantas que se pasan lo que les sobra. */
export default function Parque() {
  const [cual, setCual] = React.useState("");
  const t = React.useRef(0);
  const va = CORRIENTES.find((c) => c.clave === cual);
  const nombre = (clave: string) => PLANTAS.find((p) => p.clave === clave)!.nombre;
  const caja = useModelo("parque", {
    datos: {},
    toma: REPOSO,
    reposo: REPOSO,
    contorno: CONTORNO,
    crece: 1.16,
    cuadro: (_, dt, mueve) => {
      if (mueve) t.current += dt / 1000;
      return { t: t.current, cual };
    },
  });

  return (
    <div className="pieza parque">
      <div className="pieza__escena">
        <Escenario caja={caja} dice="Gírelo">
          {PLANTAS.map((p) => (
            <span key={p.clave} className="parque__nombre" data-en={TECHO[p.clave].join()} data-va={!va || va.de === p.clave || va.a === p.clave ? "" : undefined}>
              <b>{CORTO[p.clave]}</b>
            </span>
          ))}
        </Escenario>
      </div>
      <div className="pieza__dice">
        <Partes de={TODAS} va={cual} cambiar={setCual} rotulo="Lo que se pasan" />
        <div className="parque__texto" aria-live="polite">
          <div key={cual} className="pieza__entra">
            <h4>{va ? va.nombre : "Cinco vecinas, cinco sobrantes"}</h4>
            {va && (
              <p className="parque__va">
                {nombre(va.de)} <span aria-label="a">→</span> {nombre(va.a)}
              </p>
            )}
            <p>{va ? va.texto : "Cada una recibe algo que otra iba a botar. Escoja un sobrante y mire de dónde sale y a dónde llega. El parque es inventado."}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
