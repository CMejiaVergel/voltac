"use client";

import * as React from "react";
import { Placa } from "./Placa";
import { Hojas, Ventana, type PropsVista } from "./Ventana";

export const COSAS = [
  { placa: "0147", que: "Taladro percutor", quien: "Luis R.", donde: "Frente norte", vuelve: "El viernes" },
  { placa: "0032", que: "Equipo de soldar", quien: "Marta P.", donde: "Taller", vuelve: "Hoy, 5:00\u00a0p.\u00a0m." },
  { placa: "0210", que: "Andamio", quien: "Jairo M.", donde: "Frente sur", vuelve: "En 12 días" },
];

/** Trazo de la firma de quien recibe, en una caja de 200 por 60. */
const FIRMA = "M8 40c9-22 19-34 24-30s-8 33-4 34 16-25 21-24-6 18-1 19 11-13 15-13 1 11 6 11 14-31 20-31-8 30-3 30 12-15 17-14 0 12 6 12 18-10 27-12 22 1 44-4";

/** ¿Quién tiene la herramienta? Se registra, se entrega y se sabe. */
export function VistaTools({ paso, tactil = false }: PropsVista) {
  const [cual, escoger] = React.useState(0);
  const c = COSAS[cual];
  return (
    <Ventana modulo="Tools" paso={paso} className="ventana--tools">
      <Hojas paso={paso}>
        <div className="registro">
          <Placa numero="0147" />
          <dl className="datos">
            <div>
              <dt>Herramienta</dt>
              <dd>{COSAS[0].que}</dd>
            </div>
            <div>
              <dt>Está en</dt>
              <dd>Bodega central</dd>
            </div>
            <div>
              <dt>Revisión</dt>
              <dd className="bien">Al día</dd>
            </div>
          </dl>
        </div>

        <div className="entrega">
          <dl className="datos">
            <div>
              <dt>Entrega</dt>
              <dd>
                <span className="chapa">0147</span> {COSAS[0].que}
              </dd>
            </div>
            <div>
              <dt>Recibe</dt>
              <dd>{COSAS[0].quien}</dd>
            </div>
          </dl>
          <div className="entrega__firma">
            <svg viewBox="0 0 200 60" role="img" aria-label="Firma de Luis R.">
              <path d={FIRMA} pathLength={1} />
            </svg>
            <p className="bien">Firmó hoy, 7:04&nbsp;a.&nbsp;m.</p>
          </div>
        </div>

        <div className="afuera">
          <div className="afuera__lista" role="group" aria-label="Escoja una herramienta">
            {COSAS.map((x, i) => (
              <button key={x.placa} type="button" aria-pressed={i === cual} disabled={!tactil && i !== cual} onClick={() => escoger(i)}>
                <span className="chapa">{x.placa}</span> <span>{x.que}</span>
              </button>
            ))}
          </div>
          <dl key={c.placa} className="datos datos--grandes" aria-live={tactil ? "polite" : undefined}>
            <div>
              <dt>La tiene</dt>
              <dd>{c.quien}</dd>
            </div>
            <div>
              <dt>Está en</dt>
              <dd>{c.donde}</dd>
            </div>
            <div>
              <dt>La devuelve</dt>
              <dd>{c.vuelve}</dd>
            </div>
          </dl>
        </div>
      </Hojas>
    </Ventana>
  );
}
