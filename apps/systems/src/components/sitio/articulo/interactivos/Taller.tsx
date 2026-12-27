"use client";

import * as React from "react";
import { TALLER } from "@/lib/articulo/datos";
import type { P3 } from "../../motor/mallas";
import { Escenario, useModelo, type Toma } from "./modelo";
import "./taller.css";

const REPOSO: Toma = { lado: -0.6, frente: 0.46 };
const CONTORNO: P3[] = [[-3, 0, 2.2], [3, 0, 2.2], [3, 0, -2.2], [-3, 2.6, 2.2], [-3, 2.6, -2.2], [3, 2.6, -2.2]];
const DONDE: Record<string, P3> = {
  esmeril: [-0.28, 1.14, -1.6],
  aceite: [-1, 0.05, 0.95],
  cilindro: [2, 0.75, -0.5],
  extintor: [-2.6, 1.05, 0.08],
  cable: [0.85, 0.04, 0.75],
  caja: [-2.25, 1.92, -1.2],
  tablero: [2.5, 1.45, -1.98],
  cascos: [-2.78, 1.5, 1.35],
  caneca: [-2.35, 0.4, 1.9],
};
const RIESGOS = TALLER.filter((x) => x.mal);

/** Un taller donde hay que encontrar lo que está mal. */
export default function Taller() {
  const [vio, setVio] = React.useState<Record<string, number>>({});
  const [ultima, setUltima] = React.useState<string | null>(null);
  const t = React.useRef(0);
  const van = RIESGOS.filter((x) => vio[x.clave]).length;
  const punto = TALLER.find((x) => x.clave === ultima);
  const caja = useModelo("taller", {
    datos: {},
    toma: REPOSO,
    reposo: REPOSO,
    contorno: CONTORNO,
    tope: 0.5,
    cuadro: (_, dt, mueve) => {
      if (mueve) t.current += dt / 1000;
      return { t: t.current, vio };
    },
  });
  const revisar = (clave: string) => {
    setVio({ ...vio, [clave]: TALLER.find((x) => x.clave === clave)!.mal ? 1 : -1 });
    setUltima(clave);
  };
  const siguiente = RIESGOS.find((x) => !vio[x.clave]);

  return (
    <div className="pieza taller3d">
      <div className="pieza__escena">
        <Escenario caja={caja} dice="Gírelo">
          {TALLER.map((x) => (
            <button key={x.clave} type="button" className="modelo__punto taller3d__cosa" data-en={DONDE[x.clave].join()} data-vio={vio[x.clave] ? (x.mal ? "mal" : "bien") : undefined} data-va={x.clave === ultima ? "" : undefined} aria-label={vio[x.clave] ? x.nombre : `Revisar ${NEUTRO[x.clave]}`} onClick={() => revisar(x.clave)} />
          ))}
        </Escenario>
      </div>
      <div className="pieza__dice">
        <p className="taller3d__cuenta" aria-live="polite">
          <b>{van}</b> de {RIESGOS.length}
        </p>
        <div className="taller3d__texto" aria-live="polite">
          <div key={ultima ?? ""} className="pieza__entra">
            <h4>{punto ? punto.nombre : "Toque lo que vea mal"}</h4>
            <p>{punto ? punto.texto : "Mire el piso, el banco, los estantes y las paredes. Ojo: también hay cosas bien puestas."}</p>
          </div>
        </div>
        {siguiente ? (
          <button type="button" className="enlace" onClick={() => revisar(siguiente.clave)}>
            {van ? "Muéstreme otro" : "Muéstreme uno"}
          </button>
        ) : (
          <button
            type="button"
            className="enlace"
            onClick={() => {
              setVio({});
              setUltima(null);
            }}
          >
            Los encontró todos. Empezar otra vez
          </button>
        )}
      </div>
    </div>
  );
}

/* Quien no ve el dibujo sabe qué está tocando, sin que se le diga si está mal. */
const NEUTRO: Record<string, string> = { esmeril: "el esmeril", aceite: "el piso del pasillo", cilindro: "el cilindro de gas", extintor: "el extintor", cable: "el cable", caja: "el estante", tablero: "el tablero eléctrico", cascos: "los cascos", caneca: "la caneca" };
