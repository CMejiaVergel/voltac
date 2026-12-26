"use client";

import * as React from "react";
import { JORNADA, horaTexto } from "@/content/jornada";
import { RECORRIDO } from "@/content/recorrido";
import { avanzar, montarGuia, seguirDia, useGuia } from "../motor/guia";
import "./guia.css";

const Flecha = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 3v17M4.5 12.5 12 20l7.5-7.5" fill="none" stroke="currentColor" strokeWidth="2.4" />
  </svg>
);

/** Lo que sigue a la portada: ya viene escrito en la página, antes de medir nada. */
const SEGUNDA = RECORRIDO[0].paradas[1].nombre;

/**
 * La guía del inicio: qué hora es, por dónde va el día y qué sigue.
 *
 * El sol recorre la misma línea que la página. Las marcas llevan directo a cada
 * solución y la flecha hace lo mismo que un gesto: pasa a la siguiente parada.
 */
export function GuiaDia() {
  const barra = React.useRef<HTMLElement>(null);
  const linea = React.useRef<HTMLOListElement>(null);
  const sol = React.useRef<HTMLSpanElement>(null);
  const hora = React.useRef<HTMLSpanElement>(null);
  const { lugares, lugar, tema } = useGuia((g) => g);
  const aqui = lugares[lugar];
  const sigue = lugares[lugar + 1];
  const previa = lugares[lugar - 1];

  React.useLayoutEffect(() => {
    const sitio = barra.current?.closest<HTMLElement>(".sitio");
    return sitio ? montarGuia(sitio) : undefined;
  }, []);

  React.useEffect(() => {
    const ol = linea.current;
    const disco = sol.current;
    const cifra = hora.current;
    if (!ol || !disco || !cifra) return;
    let marcas: number[] = [];
    let dicha = "";
    let donde = 0;
    const poner = () => {
      const i = Math.min(marcas.length - 1, Math.floor(donde));
      const a = marcas[i] ?? 0;
      const b = marcas[i + 1] ?? a;
      disco.style.transform = `translate3d(${(a + (b - a) * (donde - i)).toFixed(1)}px, 0, 0)`;
    };
    const medir = () => {
      marcas = [...ol.children].map((li) => (li as HTMLElement).offsetLeft);
      poner();
    };
    const observador = new ResizeObserver(medir);
    observador.observe(ol);
    const quitar = seguirDia((momento, minutos) => {
      donde = momento;
      poner();
      const texto = horaTexto(Math.round(minutos / 5) * 5);
      if (texto !== dicha) cifra.textContent = dicha = texto;
    });
    return () => {
      observador.disconnect();
      quitar();
    };
  }, []);

  return (
    <nav ref={barra} className="guia" aria-label="Guía del recorrido" data-abre={lugar ? undefined : "si"} data-fin={aqui?.escena === "noche" ? "si" : undefined} data-tema={tema ?? undefined}>
      <span ref={hora} className="guia__hora" aria-hidden="true">
        {horaTexto(JORNADA[0].minutos)}
      </span>

      <p className="solo-lector" aria-live="polite">
        {lugar > 0 && aqui.nombre}
      </p>

      <div className="guia__dia">
        <span ref={sol} className="guia__sol" aria-hidden="true" />
        <ol ref={linea}>
          {JORNADA.map((m) => (
            <li key={m.id} data-lejos={tema && m.slug && m.id !== tema ? "si" : undefined}>
              {m.corto && (
                <a href={`#${m.id}`} aria-current={aqui?.escena === m.id ? "step" : undefined}>
                  {m.corto}
                </a>
              )}
            </li>
          ))}
        </ol>
      </div>

      <button type="button" className="guia__sube" disabled={!previa} onClick={() => avanzar(-1)}>
        <Flecha />
        <span className="solo-lector">Volver a la parada anterior</span>
      </button>
      <button type="button" className="guia__baja" disabled={lugares.length > 0 && !sigue} onClick={() => avanzar(1)}>
        <span className="guia__sigue" data-larga={(sigue?.nombre.length ?? 0) > 24 ? "" : undefined}>
          {lugar > 0 && <span>Siguiente</span>} <strong>{sigue?.nombre ?? SEGUNDA}</strong>
        </span>
        <span className="guia__flecha">
          <Flecha />
        </span>
      </button>
    </nav>
  );
}
