"use client";

import * as React from "react";
import { JORNADA, horaTexto } from "@/content/jornada";

const ALBA = 6 * 60;
const OCASO = 18 * 60;

/**
 * El reloj de la página: el sol recorre el cielo a medida que se avanza y la
 * hora coincide con la de cada escena. También sirve para volver a la lista.
 */
export function CartaSolar() {
  const caja = React.useRef<HTMLAnchorElement>(null);
  const sol = React.useRef<SVGCircleElement>(null);
  const hora = React.useRef<HTMLSpanElement>(null);

  React.useEffect(() => {
    // Se guardan aquí: al cambiar de página React vacía las referencias antes de
    // que este efecto se limpie, y el observador alcanza a dispararse en medio.
    const el = caja.current;
    const disco = sol.current;
    const cifra = hora.current;
    if (!el || !disco || !cifra) return;
    let puntos: { y: number; m: number }[] = [];
    let pedido = 0;
    let dicha = "";
    let reposo = 0;

    const medir = () => {
      puntos = [...document.querySelectorAll<HTMLElement>("[data-momento]")].map((e) => ({
        y: e.getBoundingClientRect().top + window.scrollY,
        m: JORNADA.find((j) => j.id === e.dataset.momento)?.minutos ?? 0,
      }));
      pintar();
    };

    const pintar = () => {
      pedido = 0;
      if (!puntos.length) return;
      const y = window.scrollY;
      let i = puntos.length - 1;
      while (i > 0 && puntos[i].y > y) i--;
      const a = puntos[i];
      const b = puntos[i + 1];
      const min = b ? a.m + (b.m - a.m) * Math.min(1, Math.max(0, (y - a.y) / Math.max(1, b.y - a.y))) : a.m;
      const texto = horaTexto(Math.round(min / 5) * 5);
      if (texto !== dicha) {
        dicha = texto;
        cifra.textContent = texto;
      }
      const g = ((min - ALBA) / (OCASO - ALBA)) * Math.PI;
      disco.style.transform = `translate(${(36 - 28 * Math.cos(g)).toFixed(2)}px, ${(33 - 25 * Math.sin(g)).toFixed(2)}px)`;
      const fin = document.documentElement.scrollHeight - window.innerHeight * 1.35;
      el.dataset.visible = y > window.innerHeight * 0.7 && y < fin ? "si" : "no";
    };

    const alMover = () => {
      if (el.dataset.quieta !== "no") el.dataset.quieta = "no";
      window.clearTimeout(reposo);
      reposo = window.setTimeout(() => (el.dataset.quieta = "si"), 1300);
      if (!pedido) pedido = requestAnimationFrame(pintar);
    };
    const observador = new ResizeObserver(medir);
    observador.observe(document.body);
    window.addEventListener("scroll", alMover, { passive: true });
    medir();
    return () => {
      observador.disconnect();
      window.removeEventListener("scroll", alMover);
      cancelAnimationFrame(pedido);
      window.clearTimeout(reposo);
    };
  }, []);

  return (
    <a ref={caja} href="#servicios" className="carta" data-visible="no" aria-label="Volver a la lista de servicios">
      <svg viewBox="0 0 72 44" aria-hidden="true">
        <path d="M8 33a28 25 0 0 1 56 0" fill="none" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.5" strokeDasharray="1 4.4" strokeLinecap="round" />
        <path d="M0 33h72" stroke="currentColor" strokeOpacity="0.6" strokeWidth="1.5" />
        <circle ref={sol} r="6" fill="var(--sol)" />
      </svg>
      <span className="carta__texto" aria-hidden="true">
        <span ref={hora} className="carta__hora">
          {horaTexto(JORNADA[0].minutos)}
        </span>
        <span className="carta__ir">Ver servicios</span>
      </span>
    </a>
  );
}
