"use client";

import * as React from "react";
import { ETAPAS } from "@/lib/articulo/datos";
import { Desliza, cuenta, useAncho } from "./comun";
import "./falla.css";

/* Días de un equipo inventado: cuándo da la primera señal y cuándo se para. */
const SENAL = 100;
const PARADA = 160;
const FIN = 185;
const DIAS = [SENAL, 124, 143, PARADA];

/** Qué tan bien está el equipo cada día, de 1 a 0. Cae despacio y al final se desploma. */
const salud = (d: number) => (d >= PARADA ? 0 : 1 - Math.pow(Math.max(0, d - 62) / (PARADA - 62), 2.3) * 0.97);

/** Si el dueño alcanza a ver el daño, según cada cuánto revisa. */
export default function Falla() {
  const [cada, setCada] = React.useState(90);
  const [caja, ancho] = useAncho<HTMLDivElement>();
  const alto = ancho < 560 ? 330 : 420;
  const [izq, der, arriba, abajo] = [6, 6, 40, 46];
  const x = (d: number) => izq + (d / FIN) * (ancho - izq - der);
  const y = (s: number) => arriba + (1 - s) * (alto - arriba - abajo);
  const curva = Array.from({ length: PARADA + 1 }, (_, d) => `${d ? "L" : "M"}${x(d).toFixed(1)} ${y(salud(d)).toFixed(1)}`).join("");

  const revisiones = Array.from({ length: Math.floor(FIN / cada) }, (_, i) => (i + 1) * cada);
  const ve = revisiones.filter((d) => d >= SENAL && d < PARADA);
  const queda = ve.length ? PARADA - ve[0] : 0;
  const seguras = Math.floor((PARADA - SENAL) / cada);
  const [titulo, texto] = seguras >= 2
    ? [`Lo ve ${seguras} veces o más`, `Le quedan ${cuenta(queda, "día", "días")} para confirmarlo, pedir el repuesto y escoger cuándo parar.`]
    : seguras === 1
      ? ["Lo ve una vez", `Le quedan ${cuenta(queda, "día", "días")}. Si esa revisión se atrasa, no lo ve.`]
      : ve.length
        ? ["Lo vio por suerte", "Si el daño hubiera empezado unos días antes o después, se le habría pasado entre una revisión y la otra."]
        : ["No lo vio", "Cuando revisó, todavía no daba señal. Cuando volvió, ya estaba parado."];

  return (
    <div className="pieza falla">
      <div ref={caja} className="pieza__escena">
        <svg width={ancho} height={alto} viewBox={`0 0 ${ancho} ${alto}`} role="img" aria-label={`Curva de falla. Revisando cada ${cada} días: ${titulo.toLowerCase()}.`}>
          <rect className="falla__ventana" x={x(SENAL)} y={arriba - 26} width={x(PARADA) - x(SENAL)} height={alto - abajo - arriba + 26} />
          <text className="falla__plazo" x={(x(SENAL) + x(PARADA)) / 2} y={arriba - 6} textAnchor="middle">
            60 días
          </text>
          <path className="falla__suelo" d={`M${izq} ${alto - abajo}H${ancho - der}`} />
          <path className="falla__curva" d={curva} />
          <path className="falla__curva" data-rota="" d={`M${x(PARADA)} ${y(salud(PARADA - 1))}V${alto - abajo}H${x(FIN)}`} />
          {revisiones.map((d) => {
            const estado = d >= PARADA ? "tarde" : d >= SENAL ? "ve" : "nada";
            return (
              <g key={d} data-estado={estado} className="falla__revision">
                <path d={`M${x(d)} ${alto - abajo}V${y(salud(d))}`} />
                <circle cx={x(d)} cy={y(salud(d))} r={estado === "ve" ? 10 : 7} />
                <text x={x(d)} y={alto - abajo + 22} textAnchor="middle">
                  {revisiones.length > 7 && ancho < 700 && (d / cada) % 2 ? "" : d}
                </text>
              </g>
            );
          })}
          {ETAPAS.map((e, i) => {
            // A la derecha de la curva hay aire; en el celular, las dos últimas no caben de ese lado.
            const izquierda = ancho < 640 && i > 1;
            return (
              <g key={e.clave} className="falla__etapa">
                <circle cx={x(DIAS[i])} cy={y(salud(DIAS[i]))} r="4.5" />
                <text x={x(DIAS[i]) + (izquierda ? -12 : 14)} y={y(salud(DIAS[i])) + (izquierda ? (i === 3 ? -14 : 16) : i === 3 ? -14 : 2)} textAnchor={izquierda ? "end" : "start"}>
                  {e.nombre}
                </text>
              </g>
            );
          })}
          <text className="falla__eje" x={izq} y={alto - 2}>
            Días
          </text>
        </svg>
      </div>
      <div className="pieza__dice">
        <Desliza rotulo="Lo reviso cada" valor={cada} dice={`${cada} días`} min={10} max={120} paso={5} cambiar={setCada} />
        <div key={titulo} className="falla__sale pieza__entra" data-bien={seguras ? "" : undefined} aria-live="polite">
          <h4>{titulo}</h4>
          <p>{texto}</p>
        </div>
      </div>
    </div>
  );
}
