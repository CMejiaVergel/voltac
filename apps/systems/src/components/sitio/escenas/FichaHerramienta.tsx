"use client";

import * as React from "react";
import { TOOLS_PRODUCT } from "@/content/services";

interface Cosa {
  tipo: string;
  placa: string;
  quien: string;
  donde: string;
  desde: string;
  aviso: string;
  /** Trazo de la firma, en una caja de 200 por 60. */
  firma: string;
}

const COSAS: Cosa[] = [
  {
    tipo: "Herramienta",
    placa: "0147",
    quien: "Luis R.",
    donde: "Frente norte",
    desde: "Hoy, 7:04\u00a0a.\u00a0m.",
    aviso: "Revisión al día",
    firma: "M8 40c9-22 19-34 24-30s-8 33-4 34 16-25 21-24-6 18-1 19 11-13 15-13 1 11 6 11 14-31 20-31-8 30-3 30 12-15 17-14 0 12 6 12 18-10 27-12 22 1 44-4",
  },
  {
    tipo: "Equipo",
    placa: "0032",
    quien: "Marta P.",
    donde: "Taller",
    desde: "Ayer, 4:40\u00a0p.\u00a0m.",
    aviso: "La calibración vence en 12 días",
    firma: "M6 46C14 22 22 8 26 11s-6 32-2 32S38 12 43 12s-5 31 0 32 10-17 15-17 0 15 5 15 11-14 16-14 2 13 8 13 9-20 14-20-3 21 3 21 26-14 40-15 20 5 46-6",
  },
  {
    tipo: "Andamio",
    placa: "0210",
    quien: "Jairo M.",
    donde: "Frente sur",
    desde: "Lunes, 6:50\u00a0a.\u00a0m.",
    aviso: "Certificado al día",
    firma: "M12 14c18-6 30-5 29 0S26 46 18 46s2-13 16-15 18 4 22 4 6-11 11-11-3 13 2 13 11-14 16-14 0 14 5 14 13-24 18-24-6 25 0 25 17-9 33-11 26 3 48-3",
  },
];

/** Lo que responde el programa cuando alguien lee la placa. */
export function FichaHerramienta() {
  const [i, escoger] = React.useState(0);
  const c = COSAS[i];
  return (
    <div className="ficha">
      <p className="ficha__nombre">{TOOLS_PRODUCT}</p>
      <div className="ficha__placas" role="group" aria-label="Escoja una placa">
        {COSAS.map((x, n) => (
          <button key={x.placa} type="button" aria-pressed={n === i} onClick={() => escoger(n)}>
            <span>{x.tipo}</span> <strong>{x.placa}</strong>
          </button>
        ))}
      </div>
      <dl key={c.placa} aria-live="polite">
        <div>
          <dt>La tiene</dt>
          <dd>{c.quien}</dd>
        </div>
        <div>
          <dt>Está en</dt>
          <dd>{c.donde}</dd>
        </div>
        <div>
          <dt>Desde</dt>
          <dd>{c.desde}</dd>
        </div>
        <div className="ficha__firma">
          <dt>Firmó al recibirla</dt>
          <dd>
            <svg viewBox="0 0 200 60" role="img" aria-label={`Firma de ${c.quien}`}>
              <path d={c.firma} pathLength={1} />
            </svg>
          </dd>
        </div>
      </dl>
      <p className="ficha__pie">
        <strong>{c.aviso}</strong> <span className="ejemplo">Datos de ejemplo</span>
      </p>
    </div>
  );
}
