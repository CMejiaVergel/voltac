"use client";

import * as React from "react";
import { PLANO } from "@/lib/articulo/datos";
import { tocable, useAncho } from "./comun";
import "./plano.css";

type P = [x: number, y: number];
interface Hoja {
  ancho: number;
  alto: number;
  /** Tanque: su centro, su ancho y su alto. */
  tanque: [x: number, y: number, w: number, h: number];
  linea: string;
  flecha: [x: number, y: number, giro: number];
  codigo: P;
  /** Por dónde va la tubería en la válvula manual: parada o acostada. */
  valvula: [x: number, y: number, giro: number];
  bomba: P;
  flujo: P;
  bajaFlujo: string;
  control: P;
  senal: string;
  controlValvula: P;
  presion: P;
  salePresion: string;
}

/* El mismo plano dos veces: acostado para una pantalla ancha y parado para el celular. */
const ANCHA: Hoja = {
  ancho: 1000,
  alto: 540,
  tanque: [132, 268, 132, 250],
  linea: "M132 393V474H972",
  flecha: [972, 474, 0],
  codigo: [612, 518],
  valvula: [240, 474, 0],
  bomba: [392, 474],
  flujo: [560, 346],
  bajaFlujo: "M560 382V474",
  control: [706, 176],
  senal: "M560 310V176H668M744 176H850V372",
  controlValvula: [850, 474],
  presion: [300, 196],
  salePresion: "M264 196H198",
};
const PARADA: Hoja = {
  ancho: 420,
  alto: 640,
  tanque: [86, 232, 104, 210],
  linea: "M86 337V520H404",
  flecha: [404, 520, 0],
  codigo: [226, 606],
  valvula: [86, 430, 90],
  bomba: [158, 520],
  flujo: [246, 410],
  bajaFlujo: "M246 446V520",
  control: [322, 238],
  senal: "M246 374V238H284M344 270V416",
  controlValvula: [344, 520],
  presion: [230, 120],
  salePresion: "M194 120H138V150",
};

const Globo = ({ en: [x, y], letras, numero, tablero = false }: { en: P; letras: string; numero: string; tablero?: boolean }) => (
  <g transform={`translate(${x} ${y})`}>
    <circle className="p-lleno" r="37" />
    {tablero && <path d="M-37 0H37" />}
    <text y={tablero ? -7 : -3} textAnchor="middle">
      {letras}
    </text>
    <text y={tablero ? 25 : 22} textAnchor="middle">
      {numero}
    </text>
  </g>
);

/** Un P&ID pequeño: se toca un símbolo y dice qué es. */
export default function Plano() {
  const [caja, ancho] = useAncho<HTMLDivElement>();
  const [cual, setCual] = React.useState(0);
  const h = ancho < 560 ? PARADA : ANCHA;
  const va = PLANO[cual];
  const [tx, ty, tw, th] = h.tanque;
  const arriba = ty - th / 2;
  const parte = (clave: string, dibujo: React.ReactNode, zona: [x: number, y: number, w: number, h: number]) => {
    const i = PLANO.findIndex((p) => p.clave === clave);
    return (
      <g className="p-parte" data-va={i === cual ? "" : undefined} data-de={clave} {...tocable(() => setCual(i))} aria-pressed={i === cual} aria-label={PLANO[i].nombre}>
        <rect className="p-zona" x={zona[0] - zona[2] / 2} y={zona[1] - zona[3] / 2} width={zona[2]} height={zona[3]} rx="8" />
        {dibujo}
      </g>
    );
  };
  const valvula = "M-28-18V18L28-18V18Z";

  return (
    <div className="pieza plano">
      <div ref={caja} className="pieza__escena">
        <svg viewBox={`0 0 ${h.ancho} ${h.alto}`} role="group" aria-label="Plano P&ID de un tanque, su bomba y el control del flujo">
          {parte(
            "linea",
            <>
              <path className="p-linea" d={h.linea} />
              <path className="p-corre" d={h.linea} />
              <path className="p-tinta" d="M-20-11L2 0-20 11Z" transform={`translate(${h.flecha[0]} ${h.flecha[1]}) rotate(${h.flecha[2]})`} />
              <text x={h.codigo[0]} y={h.codigo[1]} textAnchor="middle">
                3″-AG-101
              </text>
            </>,
            [h.codigo[0], h.codigo[1] - 26, 200, 92],
          )}
          {parte("senal", <path className="p-senal" d={h.senal} />, h === ANCHA ? [790, 250, 160, 120] : [246, 300, 90, 100])}
          {parte(
            "tanque",
            <>
              <path className="p-lleno" d={`M${tx - tw / 2} ${arriba + 30}q0-30 ${tw / 2}-30t${tw / 2} 30v${th - 60}q0 30-${tw / 2} 30t-${tw / 2}-30z`} />
              <text x={tx} y={ty + 9} textAnchor="middle">
                T-101
              </text>
            </>,
            [tx, ty, tw + 10, th + 6],
          )}
          {parte(
            "alivio",
            <g transform={`translate(${tx - (h === ANCHA ? 0 : 20)} ${arriba - 34})`}>
              <path d="M0 34V14" />
              <path className="p-lleno" d="M0-4l-15 22h30zM0-4l22-15v30z" />
              <path d="M0-4V-14l-9-5 18-6-18-6 18-6-9-4M22-4h26" />
              <text x={h === ANCHA ? 58 : 40} y={h === ANCHA ? 5 : -28}>
                PSV-103
              </text>
            </g>,
            h === ANCHA ? [tx + 66, arriba - 34, 220, 84] : [tx + 44, arriba - 44, 200, 96],
          )}
          {parte(
            "presion",
            <>
              <path d={h.salePresion} />
              <Globo en={h.presion} letras="PI" numero="102" />
            </>,
            [h.presion[0], h.presion[1], 96, 96],
          )}
          {parte("valvula", <path className="p-lleno" d={valvula} transform={`translate(${h.valvula[0]} ${h.valvula[1]}) rotate(${h.valvula[2]})`} />, [h.valvula[0], h.valvula[1], 92, 84])}
          {parte(
            "bomba",
            <g transform={`translate(${h.bomba[0]} ${h.bomba[1]})`}>
              <path className="p-lleno" d="M-22 40l10-18h24l10 18z" />
              <circle className="p-lleno" r="32" />
              <path className="p-tinta" d="M-12-18L20 0-12 18Z" />
              <text x="0" y="-46" textAnchor="middle">
                P-101
              </text>
            </g>,
            [h.bomba[0], h.bomba[1] - 14, 100, 130],
          )}
          {parte(
            "flujo",
            <>
              <path d={h.bajaFlujo} />
              <Globo en={h.flujo} letras="FT" numero="101" />
            </>,
            [h.flujo[0], h.flujo[1] + 10, 100, 120],
          )}
          {parte("control", <Globo en={h.control} letras="FIC" numero="101" tablero />, [h.control[0], h.control[1], 100, 92])}
          {parte(
            "control-valvula",
            <g transform={`translate(${h.controlValvula[0]} ${h.controlValvula[1]})`}>
              <path d="M0 0V-56" />
              <path className="p-lleno" d="M-30-56a30 30 0 0 1 60 0z" />
              <path className="p-lleno" d={valvula} />
              <text x={h === ANCHA ? 46 : 0} y={h === ANCHA ? -58 : 52} textAnchor={h === ANCHA ? "start" : "middle"}>
                FV-101
              </text>
            </g>,
            h === ANCHA ? [h.controlValvula[0] + 44, h.controlValvula[1] - 40, 190, 130] : [h.controlValvula[0], h.controlValvula[1] - 20, 110, 170],
          )}
        </svg>
      </div>
      <div className="pieza__dice plano__dice">
        <div key={va.clave} className="pieza__entra" aria-live="polite">
          <h4>{va.nombre}</h4>
          <p className="plano__sena">{va.sena}.</p>
          <p>{va.texto}</p>
        </div>
        <div className="plano__pasa">
          <button type="button" onClick={() => setCual((cual + 1) % PLANO.length)}>
            {cual === PLANO.length - 1 ? "Volver al primero" : "Ver el siguiente"}
          </button>
          <span>
            {cual + 1} de {PLANO.length}
          </span>
        </div>
      </div>
    </div>
  );
}
