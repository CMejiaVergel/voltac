"use client";

import * as React from "react";
import { Hojas, Ventana, type PropsVista } from "./Ventana";

/** Cada cuántos meses le toca a cada pieza del motor. */
export const PLANES = [
  { pieza: "Rodamiento", que: "Medir vibración", cada: "30 días", meses: 1 },
  { pieza: "Ventilador", que: "Limpiar aspas", cada: "90 días", meses: 3 },
  { pieza: "Bobinado", que: "Medir aislamiento", cada: "180 días", meses: 6 },
];
/** Lo que dice el encabezado en cada paso. */
const LEMAS = ["Plan de mantenimiento", "Orden 218, Marta P.", "Últimas 7 revisiones"];
const MESES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

export const MAXIMO = 4.5;
/** Lo que se ha medido en las últimas revisiones, en milímetros por segundo. */
const ANTES = [2.1, 2.3, 2.2, 2.8, 3.1, 3.9];

const TOPE = 7;
const cifra = (n: number) => n.toFixed(1).replace(".", ",");

/** Vibración de cada revisión contra el máximo permitido. */
function Historia({ hoy }: { hoy: number }) {
  const medidas = [...ANTES, hoy];
  const x = (i: number) => 14 + (i * 372) / (medidas.length - 1);
  const y = (v: number) => 150 - (v / TOPE) * 140;
  const mal = hoy > MAXIMO;
  return (
    <svg className="historia" viewBox="0 0 440 160" role="img" aria-label={`Vibración de las últimas siete revisiones: subió de ${cifra(ANTES[0])} a ${cifra(hoy)}. El máximo es ${cifra(MAXIMO)}.`}>
      <path className="historia__piso" d="M0 150H440" />
      <path className="historia__maximo" d={`M0 ${y(MAXIMO)}H440`} />
      <text x="0" y={y(MAXIMO) - 9}>
        Máximo {cifra(MAXIMO)}
      </text>
      <path className="historia__linea" pathLength={1} d={`M${medidas.map((v, i) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("L")}`} />
      <circle className={mal ? "historia__hoy mal" : "historia__hoy"} cx={x(medidas.length - 1)} cy={y(hoy)} r="8" />
      <text className="historia__cifra" x={x(medidas.length - 1) + 15} y={y(hoy) + 8}>
        {cifra(hoy)}
      </text>
    </svg>
  );
}

/**
 * ¿Cuándo se revisó este motor? Se programa, se revisa y se sabe.
 *
 * El motor de arriba es una imagen. En su escena, el que se abrió pieza por pieza
 * llega justo a ese puesto y se queda andando: `alMedir` le cuenta cuánto vibra.
 */
export function VistaMantenimiento({ paso, tactil = false, alMedir }: PropsVista & { alMedir?: (medida: number) => void }) {
  const [medida, medir] = React.useState(5.2);
  const id = React.useId();
  const mal = medida > MAXIMO;
  return (
    <Ventana modulo="Maintenance" paso={paso} className="ventana--mantenimiento">
      <div className="motor-q">
        <picture>
          <source type="image/avif" srcSet="/sitio/motor/armado-720.avif" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/sitio/motor/armado-720.webp" width={720} height={420} alt="" decoding="async" />
        </picture>
        <p>
          <strong>Motor 3</strong> <span key={paso}>{LEMAS[paso] ?? LEMAS[0]}</span>
        </p>
      </div>
      <Hojas paso={paso}>
        <div className="planes">
          <p className="planes__meses" aria-hidden="true">
            {MESES.map((m) => (
              <span key={m}>{m}</span>
            ))}
          </p>
          <ul>
            {PLANES.map((p) => (
              <li key={p.pieza}>
                <p>
                  <strong>{p.pieza}</strong> <span>{p.que}</span> <em>Cada {p.cada}</em>
                </p>
                <div aria-hidden="true">
                  {MESES.map((m, i) => (
                    <i key={m} data-toca={i % p.meses ? undefined : ""} style={{ "--i": i } as React.CSSProperties} />
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="orden">
          <ul className="orden__lista">
            {["Limpieza", "Ajuste de tornillos"].map((t, i) => (
              <li key={t} style={{ "--i": i } as React.CSSProperties}>
                <svg viewBox="0 0 22 22" aria-hidden="true">
                  <path d="m5 11.5 4 4 8-9" pathLength={1} />
                </svg>
                {t}
              </li>
            ))}
          </ul>
          <div className="medida-q" data-mal={mal ? "" : undefined}>
            <label htmlFor={id}>Vibración</label>
            <output htmlFor={id}>
              {cifra(medida)} <small>mm/s</small>
            </output>
            <div className="medida-q__riel" style={{ "--v": medida / 8, "--m": MAXIMO / 8 } as React.CSSProperties}>
              <input
                id={id}
                type="range"
                min={1}
                max={8}
                step={0.1}
                value={medida}
                disabled={!tactil}
                aria-valuetext={`${cifra(medida)} milímetros por segundo. ${mal ? "Fuera de rango" : "Dentro de su rango"}`}
                onChange={(e) => {
                  medir(Number(e.target.value));
                  alMedir?.(Number(e.target.value));
                }}
              />
            </div>
            <p>{mal ? `Fuera de rango. El máximo es ${cifra(MAXIMO)}.` : `Dentro de su rango. El máximo es ${cifra(MAXIMO)}.`}</p>
          </div>
        </div>

        <div className="quedo">
          <Historia hoy={medida} />
          <dl className="datos datos--dos">
            <div>
              <dt>Se revisó</dt>
              <dd>Hoy, Marta P.</dd>
            </div>
            <div>
              <dt>Vuelve a tocar</dt>
              <dd>En 30 días</dd>
            </div>
          </dl>
        </div>
      </Hojas>
    </Ventana>
  );
}
