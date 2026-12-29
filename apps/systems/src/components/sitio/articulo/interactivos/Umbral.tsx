"use client";

import * as React from "react";
import { UMBRALES } from "@/lib/articulo/datos";
import { Desliza, Escoge, miles } from "./comun";
import "./umbral.css";

/* Del control a la fracción del umbral: la mitad del recorrido llega justo al límite. */
const fraccion = (v: number) => (v <= 50 ? v / 50 : 1 + ((v - 50) / 50) * 1);
/** Una cifra que alguien diría: 170, no 168,4. */
function redonda(n: number) {
  const paso = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, n))) - 1);
  return Math.round(n / paso) * paso;
}

/** Lo que se guarda contra el límite del decreto. */
export default function Umbral() {
  const [cual, setCual] = React.useState(UMBRALES[1].clave);
  const [v, setV] = React.useState(34);
  const u = UMBRALES.find((x) => x.clave === cual)!;
  const guarda = redonda(fraccion(v) * u.toneladas);
  const pasa = guarda >= u.toneladas;
  const nivel = Math.min(1, guarda / (u.toneladas * 2));

  return (
    <div className="pieza umbral" data-pasa={pasa ? "" : undefined}>
      <div className="pieza__escena">
        <svg viewBox="0 0 640 420" role="img" aria-label={`Un tanque con ${miles(guarda)} toneladas de ${u.nombre}. El límite es ${miles(u.toneladas)}.`}>
          <defs>
            <clipPath id="umbral-tanque">
              <path d="M130 90q0-46 190-46t190 46v250q0 46-190 46T130 340Z" />
            </clipPath>
          </defs>
          <g clipPath="url(#umbral-tanque)">
            <rect className="umbral__vacio" width="640" height="420" />
            <g className="umbral__lleno" style={{ transform: `translateY(${(1 - nivel) * 296 + 90}px)` }}>
              <rect x="100" y="0" width="440" height="460" />
              <path d="M100 1q27-12 55 0t55 0 55 0 55 0 55 0 55 0 55 0 55 0v14H100z" />
            </g>
          </g>
          <path className="umbral__borde" d="M130 90q0-46 190-46t190 46v250q0 46-190 46T130 340Z" />
          <path className="umbral__escalera" d="M452 58V366M480 66V360M452 90h28M452 120h28M452 150h28M452 180h28M452 210h28M452 240h28M452 270h28M452 300h28M452 330h28" />
          <g className="umbral__limite">
            <path d="M96 238H540" />
            <text x="634" y="230" textAnchor="end">
              Límite
            </text>
            <text x="634" y="262" textAnchor="end">
              {miles(u.toneladas)} t
            </text>
          </g>
          <text className="umbral__guarda" x="290" y="318" textAnchor="middle">
            {miles(guarda)} t
          </text>
        </svg>
      </div>
      <div className="pieza__dice">
        <Escoge de={UMBRALES} va={cual} cambiar={setCual} rotulo="Qué guarda" />
        <Desliza rotulo="Lo máximo que puede haber" valor={v} dice={`${miles(guarda)} t`} min={1} max={100} cambiar={setV} />
        <div className="umbral__sale" aria-live="polite">
          <h4>{pasa ? "Queda clasificada" : "Está por debajo"}</h4>
          <p>
            {pasa
              ? "Con esa cantidad le aplica el Programa de Prevención de Accidentes Mayores: tiene que registrarse y entregar el informe de seguridad."
              : `Le faltan ${miles(u.toneladas - guarda)} toneladas para llegar al límite. Cuente todo lo que la planta puede tener al mismo tiempo, no lo que hay hoy.`}
          </p>
        </div>
      </div>
    </div>
  );
}
