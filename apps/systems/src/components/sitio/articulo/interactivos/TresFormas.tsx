"use client";

import * as React from "react";
import { FORMAS } from "@/lib/articulo/datos";
import type { P3 } from "../../motor/mallas";
import { hayMovimiento } from "../../motor/modo";
import { Desliza, Escoge, miles } from "./comun";
import { Escenario, useModelo, type Toma } from "./modelo";
import "./tres-formas.css";

const REPOSO: Toma = { lado: -0.55, frente: 0.24 };
const CONTORNO: P3[] = [[-2.5, 0, 0], [2.3, 0, 0], [0, 1.6, 0], [0, -1.4, 0], [-1, -1.26, 1.2], [1, -1.26, 1.2]];
/** Desarmado mide casi tres veces más: hay que verlo de más lejos. */
const ABIERTO: Toma = { lado: -0.42, frente: 0.3, cerca: 0.38, mira: [-0.55, 0, 0] };
const EN_FICHA: Toma = { lado: -0.75, frente: 0.26, cerca: 0.72, mira: [0, 0.05, 0] };

type Forma = "modelo" | "scada" | "gemelo";
const LECTURAS = [
  { clave: "rpm", nombre: "Velocidad", unidad: "rpm", de: 1758, vaiven: 4, decimales: 0 },
  { clave: "amp", nombre: "Corriente", unidad: "A", de: 42.1, vaiven: 0.6, decimales: 1 },
  { clave: "temp", nombre: "Temperatura", unidad: "°C", de: 68, vaiven: 0.8, decimales: 0 },
  { clave: "vib", nombre: "Vibración", unidad: "mm/s", de: 2.3, vaiven: 0.15, decimales: 1 },
];

/** Números que se mueven un poco, como en un tablero de verdad. Son inventados. */
function useLecturas(viva: boolean) {
  const [serie, setSerie] = React.useState(() => Array.from({ length: 40 }, (_, k) => onda(k)));
  React.useEffect(() => {
    if (!viva || !hayMovimiento()) return;
    let k = 40;
    const cada = setInterval(() => setSerie((s) => [...s.slice(1), onda(k++)]), 700);
    return () => clearInterval(cada);
  }, [viva]);
  return serie;
}
const onda = (k: number) => Math.sin(k * 0.55) * 0.5 + Math.sin(k * 0.21 + 1) * 0.35 + Math.sin(k * 1.7) * 0.15;

function Scada({ serie }: { serie: number[] }) {
  const v = serie[serie.length - 1];
  return (
    <div className="scada" aria-hidden="true">
      <p className="scada__cab">
        <b>M-204</b> Bomba de agua <i>En marcha</i>
      </p>
      <ul>
        {LECTURAS.map((l) => (
          <li key={l.clave}>
            {l.nombre}
            <b>
              {miles(l.de + v * l.vaiven, l.decimales)} <small>{l.unidad}</small>
            </b>
          </li>
        ))}
      </ul>
      <div className="scada__curva">
        <span>Temperatura</span>
        <svg viewBox="0 0 390 100" preserveAspectRatio="none">
          <path d="M0 25H390M0 50H390M0 75H390" />
          <polyline points={serie.map((s, k) => `${k * 10},${(50 - s * 32).toFixed(1)}`).join(" ")} />
        </svg>
      </div>
      <p className="scada__ordenes">
        <span>Arrancar</span>
        <span>Parar</span>
      </p>
    </div>
  );
}

function Fichas({ serie }: { serie: number[] }) {
  const v = serie[serie.length - 1];
  return (
    <div className="fichas" aria-hidden="true">
      <div>
        <h5>Ficha</h5>
        <p>
          <b>M-204</b>
          45 kW, 1.760 rpm. Mueve la bomba P-101.
        </p>
      </div>
      <div>
        <h5>Plano</h5>
        <svg viewBox="0 0 150 64">
          <path d="M2 44H52M88 44H148M70 27V20" />
          <circle cx="70" cy="44" r="17" />
          <path data-lleno="" d="M62 34 81 44 62 54z" />
          <g data-este="">
            <rect x="57" y="2" width="26" height="18" rx="2" />
            <text x="70" y="16" textAnchor="middle">
              M
            </text>
          </g>
          <path d="m114 35 18 18V35l-18 18z" />
        </svg>
      </div>
      <div>
        <h5>Historia</h5>
        <ul>
          <li>
            <b>12 mar</b> Rodamiento nuevo
          </li>
          <li>
            <b>4 jun</b> Engrase
          </li>
          <li data-toca="">
            <b>4 dic</b> Le toca engrase
          </li>
        </ul>
      </div>
      <div>
        <h5>Ahora</h5>
        <p className="fichas__dato">
          {miles(68 + v * 0.8)} <small>°C</small>
        </p>
      </div>
    </div>
  );
}

/** El mismo motor como modelo, como tablero y como gemelo. */
export default function TresFormas() {
  const [cual, setCual] = React.useState<Forma>("modelo");
  const [suelto, setSuelto] = React.useState(0);
  const va = React.useRef({ abre: 0, giro: 0 });
  const forma = FORMAS.find((f) => f.clave === cual)!;
  const serie = useLecturas(cual !== "modelo");
  const abre = cual === "modelo" ? suelto / 100 : 0;
  const toma = React.useMemo<Toma>(() => {
    if (cual === "gemelo") return EN_FICHA;
    const t = Math.min(1, abre * 1.6);
    const m = (a: number, b: number) => a + (b - a) * t;
    return { lado: m(REPOSO.lado, ABIERTO.lado), frente: m(REPOSO.frente, ABIERTO.frente), cerca: m(1, ABIERTO.cerca!), mira: ABIERTO.mira };
  }, [cual, abre]);

  const caja = useModelo("motor", {
    datos: {},
    toma,
    reposo: REPOSO,
    contorno: CONTORNO,
    cuadro: (_, dt, mueve) => {
      const v = va.current;
      v.abre = mueve ? abre + (v.abre - abre) * Math.exp(-dt / 200) : abre;
      // Desarmado no gira.
      if (mueve) v.giro += dt * 0.006 * Math.max(0, 1 - v.abre * 6);
      return { abre: v.abre, giro: v.giro, alerta: 0 };
    },
  });

  return (
    <div className="pieza formas">
      <div className="pieza__escena" data-ve={cual}>
        <Escenario caja={caja} dice="Gírelo">
          {cual === "scada" && <Scada serie={serie} />}
          {cual === "gemelo" && <Fichas serie={serie} />}
        </Escenario>
      </div>
      <div className="pieza__dice">
        <Escoge de={FORMAS as unknown as { clave: Forma; nombre: string }[]} va={cual} cambiar={setCual} rotulo="Cómo verlo" />
        <div className="formas__texto" aria-live="polite">
          <div key={cual} className="pieza__entra">
            <h4>{forma.responde}</h4>
            <p>{forma.texto}</p>
            <p>{forma.falta}</p>
          </div>
        </div>
        <div className="formas__desarma" data-se-ve={cual === "modelo" ? "" : undefined}>
          <Desliza rotulo="Desármelo" valor={suelto} dice={suelto ? `${suelto} %` : "Armado"} min={0} max={100} cambiar={setSuelto} />
        </div>
      </div>
    </div>
  );
}
