"use client";

import * as React from "react";
import { juego, FOTOS } from "@/content/imagenes";
import { alCuadro, curva } from "../motor/cuadro";
import { useAqui } from "../motor/guia";
import { hayMovimiento } from "../motor/modo";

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
const VENCE = HISTORIA[3].dia;
/** 18 de diciembre. */
const HOY = 261;

const donde = (dia: number) => (dia - PRIMERO) / (ULTIMO - PRIMERO);
const suave = curva(0.5, 0, 0.2, 1);

/** Lo que aparece al tocar un equipo: qué es, en qué plano está y qué le han hecho. */
export function HojaDeVida({ alVencer }: { alVencer: (vencida: boolean) => void }) {
  const [dia, setDia] = React.useState(HOY);
  const aqui = useAqui("planta", 1);
  const visto = React.useRef(false);
  const parar = React.useRef<(() => void) | null>(null);
  const vencida = dia >= VENCE;
  const hecho = HISTORIA.findLast((h) => h.dia <= dia) ?? HISTORIA[0];

  React.useEffect(() => alVencer(vencida), [vencida, alVencer]);

  // La primera vez la rueda recorre el año sola, para que se vea que se mueve.
  React.useEffect(() => {
    if (!aqui || visto.current || !hayMovimiento()) return;
    setDia(PRIMERO);
    let pasa = -650;
    const quitar = alCuadro((_ahora, dt) => {
      pasa += dt;
      const t = Math.max(0, pasa / 2100);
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
  }, [aqui]);

  const mover = (d: number) => {
    visto.current = true;
    parar.current?.();
    setDia(d);
  };

  return (
    <div className="vida" data-vencida={vencida ? "si" : undefined} style={{ "--v": donde(dia) } as React.CSSProperties}>
      <div className="vida__equipo">
        <picture>
          <source type="image/avif" srcSet={juego(FOTOS.valvula, "avif")} sizes="260px" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`${FOTOS.valvula.base}-1200.webp`} width={2200} height={1467} alt="" loading="lazy" decoding="async" />
        </picture>
        <div>
          <h4>Válvula V-204</h4>
          <p>De compuerta, 6 pulgadas</p>
          <p>Plano 014, hoja 3</p>
        </div>
      </div>

      <div className="vida__lectura">
        <label htmlFor="historial">Recorra su historial</label>
        <output htmlFor="historial">{fecha(dia)}</output>
      </div>
      <div className="vida__control">
        <input
          id="historial"
          type="range"
          min={PRIMERO}
          max={ULTIMO}
          value={dia}
          aria-valuetext={`${fecha(dia)}. ${hecho.titulo}`}
          onChange={(e) => mover(Number(e.target.value))}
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
      <p className="vida__estado">
        <strong>{hecho.titulo}</strong> {hecho.detalle}
      </p>
      <p className="ejemplo">Datos de ejemplo</p>
    </div>
  );
}
