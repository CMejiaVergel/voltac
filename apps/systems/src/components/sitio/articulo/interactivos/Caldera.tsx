"use client";

import * as React from "react";
import { CALDERA } from "@/lib/articulo/datos";
import type { P3 } from "../../motor/mallas";
import { Partes } from "./comun";
import { Escenario, useModelo, type Toma } from "./modelo";
import "./caldera.css";

const REPOSO: Toma = { lado: 0.42, frente: 0.2 };
const CONTORNO: P3[] = [[-3.23, -2.04, 1.5], [-3.34, -0.4, 0], [2.67, -2.04, 1.5], [2.4, 2.42, 0], [-1, 2.45, 0], [2.67, -2.04, -1.5]];

/** Dónde está cada parte y desde dónde se ve mejor. */
const DONDE: Record<string, { en: P3; toma: Toma; adentro?: boolean }> = {
  quemador: { en: [-2.8, -0.55, 0.34], toma: { lado: 0.85, frente: 0.16, cerca: 1.3, mira: [-2.4, -0.4, 0] } },
  hogar: { en: [-0.7, -0.62, 0.36], toma: { lado: 0.2, frente: 0.14, cerca: 1.3, mira: [-0.5, -0.4, 0] }, adentro: true },
  camara: { en: [1.48, -0.42, 0.05], toma: { lado: 0.1, frente: 0.12, cerca: 1.45, mira: [1.2, -0.1, 0] }, adentro: true },
  tubos: { en: [-0.2, 0.42, 0.08], toma: { lado: 0.3, frente: 0.16, cerca: 1.35, mira: [-0.4, 0.15, 0] }, adentro: true },
  agua: { en: [0.7, 0.72, 0.02], toma: { lado: 0.22, frente: 0.26, cerca: 1.25, mira: [0.2, 0.3, 0] }, adentro: true },
  salida: { en: [0.42, 2.3, 0.1], toma: { lado: 0.3, frente: 0.22, cerca: 1.4, mira: [0.42, 1.6, 0] } },
  seguridad: { en: [-0.78, 2.1, 0.08], toma: { lado: 0.3, frente: 0.2, cerca: 1.4, mira: [-0.8, 1.6, 0] } },
  manometro: { en: [-2.66, 0.92, -0.32], toma: { lado: 1.12, frente: 0.12, cerca: 1.45, mira: [-2.4, 0.5, -0.3] } },
  nivel: { en: [-2.7, 0.58, -0.8], toma: { lado: 1.12, frente: 0.12, cerca: 1.45, mira: [-2.4, 0.4, -0.5] } },
  purga: { en: [0.75, -1.2, 1.2], toma: { lado: 0.2, frente: 0.3, cerca: 1.4, mira: [0.75, -1.1, 0.8] } },
  chimenea: { en: [2.2, 1.75, 0.27], toma: { lado: 0.06, frente: 0.14, cerca: 1.3, mira: [1.7, 1, 0] } },
};

/** La caldera abierta: se gira, se cierra y se toca cada parte. */
export default function Caldera() {
  const [cual, setCual] = React.useState<string | null>(null);
  const [abierta, setAbierta] = React.useState(true);
  const va = React.useRef({ abre: 0, t: 0 });
  const punto = CALDERA.find((p) => p.clave === cual);
  const toca = (clave: string) => {
    setCual(clave);
    if (DONDE[clave].adentro) setAbierta(true);
  };

  const caja = useModelo("caldera", {
    datos: {},
    toma: cual ? DONDE[cual].toma : REPOSO,
    reposo: REPOSO,
    contorno: CONTORNO,
    cuadro: (ahora, dt, mueve) => {
      const v = va.current;
      const quiere = abierta ? 1 : 0;
      v.abre = mueve ? quiere + (v.abre - quiere) * Math.exp(-dt / 330) : quiere;
      if (Math.abs(v.abre - quiere) < 0.002) v.abre = quiere;
      if (mueve) v.t += dt / 1000;
      return { abre: v.abre, t: v.t, toca: cual ?? "", late: mueve ? 0.5 + 0.5 * Math.sin(ahora / 260) : 1 };
    },
  });

  return (
    <div className="pieza caldera">
      <div className="pieza__escena">
        <Escenario caja={caja}>
          {CALDERA.map((p) => (
            <button key={p.clave} type="button" className="modelo__punto" data-en={DONDE[p.clave].en.join()} aria-label={p.nombre} aria-pressed={p.clave === cual} title={p.nombre} onClick={() => toca(p.clave)} />
          ))}
        </Escenario>
        <button type="button" className="caldera__abre" aria-pressed={abierta} onClick={() => setAbierta(!abierta)}>
          {abierta ? "Cerrarla" : "Abrirla"}
        </button>
      </div>
      <div className="pieza__dice">
        <div className="caldera__texto" aria-live="polite">
          {punto ? (
            <div key={punto.clave} className="pieza__entra">
              <h4>{punto.nombre}</h4>
              <p>{punto.texto}</p>
            </div>
          ) : (
            <div>
              <h4>El fuego va por dentro de los tubos</h4>
              <p>Los gases cruzan la caldera tres veces antes de salir. En cada cruce le dejan calor al agua que los rodea. Toque una parte para saber qué hace.</p>
            </div>
          )}
        </div>
        <Partes de={CALDERA} va={cual} cambiar={toca} rotulo="Partes de la caldera" />
      </div>
    </div>
  );
}
