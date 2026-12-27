"use client";

import { Hojas, Ventana, type PropsVista } from "./Ventana";
import "./vista-plano.css";

const GLOBOS = [
  { letras: "PT", numero: "101", x: 262, y: 200, sale: "M262 172V122", que: "Presión del vapor" },
  { letras: "LT", numero: "102", x: 34, y: 206, sale: "M34 234V262H70", que: "Nivel del agua" },
  { letras: "TT", numero: "103", x: 262, y: 352, sale: "M262 324V290H232", que: "Temperatura" },
];
const DOCUMENTOS = [
  ["Plano 021, hoja 1", "PDF"],
  ["Manual del fabricante", "PDF"],
  ["Certificado de prueba", "Foto"],
];
const LINEAS = ["M150 230V122H292", "M10 392H150V322", "M150 168H82V148"];

/** Un equipo y su plano: se crea, se instrumenta, se le adjuntan los papeles y, si algo cambia, el plano se dibuja otra vez. */
export function VistaPlano({ paso }: PropsVista) {
  return (
    <Ventana modulo="Digital Twins" paso={paso} className="ventana--plano">
      <div className="hoja-plano">
        <svg viewBox="0 0 300 440" role="img" aria-label="Plano inventado de una caldera con su tubería, su válvula y sus instrumentos">
          <g key={paso === 3 ? "nuevo" : "viejo"} className="hoja-plano__lineas">
            {LINEAS.map((d, i) => (
              <path key={d} d={d} pathLength={1} style={{ "--i": i } as React.CSSProperties} />
            ))}
            <path className="hoja-plano__llena" d="M284 114l14 8-14 8zM142 344l8-16 8 16zM74 112l8-14 8 14z" />
          </g>
          <g className="hoja-plano__equipo">
            <rect x="70" y="232" width="162" height="90" rx="22" />
            <path d="M100 322v16M202 322v16M46 260h24v36H46z" />
            <path className="hoja-plano__llama" d="M58 289c-7-3-7-10-1-17 0 5 3 5 4 9 1-2 2-3 2-5 4 6 2 11-5 13z" />
            <text x="151" y="286" textAnchor="middle">
              C-101
            </text>
          </g>
          <g className="hoja-plano__linea">
            <circle cx="82" cy="392" r="19" />
            <path className="hoja-plano__llena" d="M75 381l18 11-18 11z" />
            <path d="M82 148l-13-20h26zM82 148l20-13v26z" />
          </g>
          <g className="hoja-plano__valvula">
            <path d="M-22-15V15L22-15V15Z" />
          </g>
          <g className="hoja-plano__medida">
            <rect x="172" y="64" width="54" height="32" rx="5" />
            <text x="199" y="88" textAnchor="middle">
              {paso === 3 ? "3″" : "2″"}
            </text>
          </g>
          {GLOBOS.map((g, i) => (
            <g key={g.letras} className="hoja-plano__globo" style={{ "--i": i, transformOrigin: `${g.x}px ${g.y}px` } as React.CSSProperties}>
              <path d={g.sale} />
              <circle cx={g.x} cy={g.y} r="28" />
              <text x={g.x} y={g.y - 2} textAnchor="middle">
                {g.letras}
              </text>
              <text className="hoja-plano__numero" x={g.x} y={g.y + 17} textAnchor="middle">
                {g.numero}
              </text>
            </g>
          ))}
        </svg>
        <p>
          Plano 021 <span>{paso === 3 ? "Revisión 4" : "Revisión 3"}</span>
        </p>
      </div>
      <Hojas paso={paso}>
        <dl className="datos">
          <div>
            <dt>Equipo nuevo</dt>
            <dd>
              <span className="chapa">C-101</span>
            </dd>
          </div>
          <div>
            <dt>Qué es</dt>
            <dd>Caldera de vapor</dd>
          </div>
          <div>
            <dt>Está en</dt>
            <dd>Cuarto de calderas</dd>
          </div>
        </dl>

        <ul className="adjuntos">
          {GLOBOS.map((g) => (
            <li key={g.letras}>
              <span className="chapa">
                {g.letras}-{g.numero}
              </span>
              <span>{g.que}</span>
            </li>
          ))}
        </ul>

        <ul className="adjuntos">
          {DOCUMENTOS.map(([que, clase]) => (
            <li key={que}>
              <strong>{que}</strong>
              <span>{clase}</span>
            </li>
          ))}
        </ul>

        <dl className="datos">
          <div>
            <dt>Se cambió</dt>
            <dd>La válvula de salida</dd>
          </div>
          <div>
            <dt>Antes y ahora</dt>
            <dd>2″ → 3″</dd>
          </div>
          <div>
            <dt>El plano</dt>
            <dd className="bien">Se dibujó otra vez</dd>
          </div>
        </dl>
      </Hojas>
    </Ventana>
  );
}
