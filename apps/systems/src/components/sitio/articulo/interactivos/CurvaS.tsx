"use client";

import * as React from "react";
import { Desliza, cuenta, useAncho } from "./comun";
import "./curva.css";

/* Una obra inventada de veinte semanas. */
const TOTAL = 20;
const FIN = 26;
const plan = (semana: number) => {
  const t = Math.min(1, Math.max(0, semana / TOTAL));
  return t * t * t * (t * (t * 6 - 15) + 10) * 100;
};
/** En qué semana debía ir en ese porcentaje. */
function debia(avance: number) {
  let [a, b] = [0, TOTAL];
  for (let i = 0; i < 30; i++) {
    const m = (a + b) / 2;
    if (plan(m) < avance) a = m;
    else b = m;
  }
  return (a + b) / 2;
}

/** El avance real contra el planeado, y los días que hay entre los dos. */
export default function CurvaS() {
  const [semana, setSemana] = React.useState(10);
  const [avance, setAvance] = React.useState(38);
  const [caja, ancho] = useAncho<HTMLDivElement>();
  const svg = React.useRef<SVGSVGElement>(null);
  const alto = ancho < 560 ? 330 : 440;
  const [izq, der, arriba, abajo] = [48, 8, 16, 34];
  const x = (s: number) => izq + (s / FIN) * (ancho - izq - der);
  const y = (p: number) => arriba + (1 - p / 100) * (alto - arriba - abajo);

  const iba = debia(avance);
  const dias = Math.round((semana - iba) * 7);
  // Al ritmo que lleva: si en diez semanas hizo lo de 8,7, las veinte le toman veintitrés.
  const termina = Math.min(99, (TOTAL * semana) / Math.max(0.5, iba));
  const tarde = Math.round(termina - TOTAL);
  const real = (s: number) => plan((s * iba) / semana);
  const trazo = (f: (s: number) => number, a: number, b: number) => Array.from({ length: 61 }, (_, i) => a + ((b - a) * i) / 60).map((s, i) => `${i ? "L" : "M"}${x(s).toFixed(1)} ${y(f(s)).toFixed(1)}`).join("");

  const llevar = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    setAvance(Math.round(Math.min(99, Math.max(1, (1 - (e.clientY - r.top - arriba) / (alto - arriba - abajo)) * 100))));
  };

  const estado = dias > 0 ? "tarde" : dias < 0 ? "antes" : "bien";
  return (
    <div className="pieza curva">
      <div ref={caja} className="pieza__escena">
        <svg ref={svg} width={ancho} height={alto} viewBox={`0 0 ${ancho} ${alto}`} role="img" aria-label={`Curva S. En la semana ${semana} debía ir en ${Math.round(plan(semana))} por ciento y va en ${avance}.`}>
          {[0, 25, 50, 75, 100].map((p) => (
            <g key={p}>
              <path className="curva__renglon" d={`M${izq} ${y(p)}H${ancho - der}`} />
              <text x={izq - 8} y={y(p) + 5} textAnchor="end">
                {p}&nbsp;%
              </text>
            </g>
          ))}
          {[0, 5, 10, 15, 20, 25].map((s) => (
            <text key={s} x={x(s)} y={alto - 6} textAnchor="middle">
              {s}
            </text>
          ))}
          <path className="curva__hoy" d={`M${x(semana)} ${y(100) - 8}V${y(0)}`} />
          <path className="curva__plan" d={trazo(plan, 0, TOTAL)} />
          <path className="curva__sigue" d={trazo(real, semana, Math.min(FIN, termina))} />
          <path className="curva__real" d={trazo(real, 0, semana)} />
          {dias !== 0 && (
            <g className="curva__mide" data-estado={estado}>
              <path d={`M${x(iba)} ${y(avance)}H${x(semana)}M${x(iba)} ${y(avance) - 8}v16`} />
              <text x={x(iba) - 12} y={y(avance) - 10} textAnchor="end">
                {cuenta(Math.abs(dias), "día", "días")}
              </text>
            </g>
          )}
          <g
            className="curva__mano"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              llevar(e);
            }}
            onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && llevar(e)}
          >
            <circle cx={x(semana)} cy={y(avance)} r="28" fill="transparent" />
            <circle className="curva__punto" cx={x(semana)} cy={y(avance)} r="12" />
          </g>
        </svg>
        <ul className="curva__leyenda">
          <li>
            <i /> Lo planeado
          </li>
          <li>
            <i /> Lo real
          </li>
          <li>
            <i /> Si sigue a este ritmo
          </li>
        </ul>
      </div>
      <div className="pieza__dice">
        <div className="curva__sale" data-estado={estado} aria-live="polite">
          <h4>{dias > 0 ? `Va ${cuenta(dias, "día", "días")} atrasada` : dias < 0 ? `Va ${cuenta(-dias, "día", "días")} adelantada` : "Va al día"}</h4>
          <p>
            Hoy debía ir en {Math.round(plan(semana))}&nbsp;% y va en {avance}&nbsp;%.{" "}
            {tarde > 0 ? `Si sigue a este ritmo, termina ${tarde > 26 ? "más de medio año" : cuenta(tarde, "semana", "semanas")} tarde.` : tarde < 0 ? `Si sigue a este ritmo, termina ${cuenta(-tarde, "semana", "semanas")} antes.` : "Si sigue a este ritmo, termina a tiempo."}
          </p>
        </div>
        <Desliza rotulo="Avance real" valor={avance} dice={`${avance} %`} min={1} max={99} cambiar={setAvance} />
        <Desliza rotulo="Semana de hoy" valor={semana} dice={String(semana)} min={3} max={20} cambiar={setSemana} />
        <p className="curva__nota">Una obra inventada, de 20 semanas.</p>
      </div>
    </div>
  );
}
