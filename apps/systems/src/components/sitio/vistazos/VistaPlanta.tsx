"use client";

import * as React from "react";
import { alCuadro, curva } from "../motor/cuadro";
import { hayMovimiento } from "../motor/modo";
import { Valvula } from "./Valvula";
import { Ventana, type PropsVista } from "./Ventana";

/* Un año inventado de una válvula, contado en días desde el primero de abril. */
const MESES = [
  ["abril", 30],
  ["mayo", 31],
  ["junio", 30],
  ["julio", 31],
  ["agosto", 31],
  ["septiembre", 30],
  ["octubre", 31],
  ["noviembre", 30],
  ["diciembre", 31],
  ["enero", 31],
  ["febrero", 28],
  ["marzo", 31],
] as const;

function fecha(dia: number): string {
  let d = dia;
  for (const [mes, largo] of MESES) {
    if (d < largo) return `${d + 1} de ${mes}`;
    d -= largo;
  }
  return "31 de marzo";
}

const HISTORIA = [
  { dia: 7, titulo: "Se cambió el empaque", detalle: "Lo hizo Marta P. el 8 de abril" },
  { dia: 136, titulo: "Revisión al día", detalle: "La hizo Jairo M. el 15 de agosto" },
  { dia: 225, titulo: "Revisión al día", detalle: "La hizo Luis R. el 12 de noviembre" },
  { dia: 317, titulo: "Revisión vencida", detalle: "Le tocaba el 12 de febrero" },
];
const PRIMERO = HISTORIA[0].dia;
const ULTIMO = 364;
const VENCE = 3;
/** 18 de diciembre. */
const HOY = 261;

/** Primero se ve cómo se arma la válvula y qué le cambiaron; después corre el año. */
const ESPERA = 2700;
const CORRE = 1900;

const donde = (dia: number) => (dia - PRIMERO) / (ULTIMO - PRIMERO);
const cualVa = (dia: number) => HISTORIA.findLastIndex((h) => h.dia <= dia);
const suave = curva(0.5, 0, 0.2, 1);

/** Lo que le han hecho a la válvula en un año. La rueda se puede girar. */
function Historial({ viva, tactil, alPasar }: { viva: boolean; tactil: boolean; alPasar: (cual: number) => void }) {
  const id = React.useId();
  const [dia, setDia] = React.useState(HOY);
  const visto = React.useRef(false);
  const parar = React.useRef<(() => void) | null>(null);
  const cual = Math.max(0, cualVa(dia));
  const hecho = HISTORIA[cual];

  React.useEffect(() => alPasar(cual), [cual, alPasar]);

  // La primera vez la rueda recorre el año sola, para que se vea que se mueve.
  React.useEffect(() => {
    if (!viva || visto.current || !hayMovimiento()) return;
    setDia(PRIMERO);
    let pasa = -ESPERA;
    const quitar = alCuadro((_ahora, dt) => {
      pasa += dt;
      const t = Math.max(0, pasa / CORRE);
      setDia(Math.round(PRIMERO + (HOY - PRIMERO) * suave(t)));
      if (t < 1) return true;
      visto.current = true;
      parar.current?.();
      return false;
    });
    parar.current = () => {
      quitar();
      parar.current = null;
    };
    return () => {
      if (!parar.current) return;
      parar.current();
      setDia(HOY);
    };
  }, [viva]);

  return (
    <div className="historial" data-vencida={cual === VENCE ? "si" : undefined} style={{ "--v": donde(dia) } as React.CSSProperties}>
      <p className="historial__lectura">
        <label htmlFor={id}>{tactil ? "Recorra su historial" : "Historial"}</label>
        <output htmlFor={id}>{fecha(dia)}</output>
      </p>
      <div className="historial__control">
        <input
          id={id}
          type="range"
          min={PRIMERO}
          max={ULTIMO}
          value={dia}
          disabled={!tactil}
          aria-valuetext={`${fecha(dia)}. ${hecho.titulo}`}
          onChange={(e) => {
            visto.current = true;
            parar.current?.();
            setDia(Number(e.target.value));
          }}
        />
        {HISTORIA.map((h) => (
          <i key={h.dia} style={{ "--en": donde(h.dia) } as React.CSSProperties} aria-hidden="true" />
        ))}
        <svg viewBox="-26 -26 52 52" aria-hidden="true">
          <circle r="21" fill="none" stroke="currentColor" strokeWidth="6" />
          <path d="M0-20V20M-17.3-10 17.3 10M-17.3 10 17.3-10" stroke="currentColor" strokeWidth="4.5" />
          <circle r="6.5" fill="currentColor" />
        </svg>
      </div>
      <p className="historial__estado">
        <strong>{hecho.titulo}</strong> <span>{hecho.detalle}</span>
      </p>
    </div>
  );
}

/** Cada línea con el color de lo que lleva por dentro. */
const LINEAS = [
  { d: "M204 128H250V226H452V120H500", color: "#8f7ff5" },
  { d: "M346 452H452V306H640V214", color: "#ff3d73" },
  { d: "M132 372V452H226", color: "#ff8a3d" },
  { d: "M700 150H762V506H452", color: "#38c6d9" },
  { d: "M330 128H400V70H560V92", color: "#4cc38a" },
];
const EQUIPOS = [
  [250, 226],
  [452, 226],
  [452, 380],
  [640, 306],
  [762, 340],
  [400, 128],
  [132, 452],
  [606, 506],
];

/** ¿Qué válvula es esta? Se dibuja la planta, se toca un equipo y se encuentra en campo. */
export function VistaPlanta({ paso, tactil = false, alVencer }: PropsVista & { alVencer?: (vencida: boolean) => void }) {
  const [hecho, setHecho] = React.useState(2);
  const alPasar = React.useCallback(
    (cual: number) => {
      setHecho(cual);
      alVencer?.(cual === VENCE);
    },
    [alVencer],
  );
  return (
    <Ventana modulo="Digital Twins" paso={paso} className="ventana--planta">
      <div className="mapa">
        <svg viewBox="0 0 800 560" role="img" aria-label="Mapa de una planta inventada, con tanques, bombas y tuberías de colores">
          <path className="mapa__calle" d="M-600 268H60M420-600V60M1400 420H760M300 1160V516" />
          <g className="mapa__obra">
            <path d="M500 92h200v122H500zM226 408h120v92H226zM500 392h180v66H500z" />
            <circle cx="132" cy="128" r="72" />
            <circle cx="132" cy="300" r="72" />
            <circle cx="296" cy="128" r="46" />
          </g>
          <g className="mapa__borde">
            <circle cx="132" cy="128" r="56" />
            <circle cx="132" cy="300" r="56" />
            <circle cx="296" cy="128" r="34" />
            <path d="M500 153h200M566 92v122M634 92v122M286 408v92M560 392v66M620 392v66" />
          </g>
          {LINEAS.map((l, i) => (
            <path key={l.d} className="mapa__linea" d={l.d} stroke={l.color} pathLength={1} style={{ "--i": i } as React.CSSProperties} />
          ))}
          {EQUIPOS.map(([x, y], i) => (
            <circle key={`${x}-${y}`} className="mapa__equipo" cx={x} cy={y} r="9" style={{ "--i": i } as React.CSSProperties} />
          ))}
          <g className="mapa__valvula" transform="translate(546 306)">
            <circle className="mapa__onda" r="26" />
            <circle r="27" />
            <path d="M-15-11V11L15-11V11Z" />
          </g>
          <g className="mapa__nombre" transform="translate(546 368)">
            <rect x="-46" y="-21" width="92" height="42" rx="5" />
            <text y="9" textAnchor="middle">
              V-204
            </text>
          </g>
        </svg>
      </div>
      <Valvula paso={paso} hecho={hecho} tactil={tactil} />

      <div className="equipo" inert={paso < 1}>
        <h4>Válvula V-204</h4>
        <p>De compuerta, 6 pulgadas</p>
        <p>Plano 014, hoja 2</p>
        <Historial viva={paso === 1} tactil={tactil} alPasar={alPasar} />
      </div>
    </Ventana>
  );
}
