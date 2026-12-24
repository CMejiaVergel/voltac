"use client";

import * as React from "react";

/**
 * Cartel tipográfico: todos los nombres llenan el mismo ancho sin cambiar de
 * alto, porque la letra tiene un eje que la angosta o la ensancha. Es el recurso
 * de los carteles de imprenta y funciona con cualquier nombre que se escriba.
 *
 * Del servidor sale ya casi cuadrado, calculado por la cantidad de letras; aquí
 * solo se afina con la medida real.
 */
const MIN = 62;
const MAX = 125;

export function Cartel({ lineas }: { lineas: { nombre: string; texto: string }[] }) {
  const lista = React.useRef<HTMLUListElement>(null);

  React.useEffect(() => {
    const ul = lista.current;
    if (!ul) return;
    const nombres = [...ul.querySelectorAll<HTMLElement>("h3 span")];
    let previo = 0;
    const ajustar = () => {
      const tope = nombres[0]?.parentElement?.clientWidth ?? 0;
      if (!tope || Math.abs(tope - previo) < 1) return;
      previo = tope;
      const poner = (v: number[]) => nombres.forEach((n, i) => n.style.setProperty("--ancho", `${v[i].toFixed(2)}%`));
      const leer = () => nombres.map((n) => n.offsetWidth);
      const bajo = nombres.map(() => MIN);
      const alto = nombres.map(() => MAX);
      poner(bajo);
      let wb = leer();
      poner(alto);
      let wa = leer();
      let x = bajo;
      // Regla falsa: en tres vueltas queda a menos de un píxel.
      for (let k = 0; k < 4; k++) {
        x = nombres.map((_, i) => {
          const t = (tope - wb[i]) / Math.max(1, wa[i] - wb[i]);
          return Math.min(MAX, Math.max(MIN, bajo[i] + t * (alto[i] - bajo[i])));
        });
        poner(x);
        const w = leer();
        w.forEach((v, i) => {
          if (v > tope) {
            alto[i] = x[i];
            wa = wa.map((q, j) => (j === i ? v : q));
          } else {
            bajo[i] = x[i];
            wb = wb.map((q, j) => (j === i ? v : q));
          }
        });
      }
    };
    void document.fonts.ready.then(ajustar);
    const observador = new ResizeObserver(ajustar);
    observador.observe(ul);
    return () => observador.disconnect();
  }, []);

  return (
    <ul ref={lista} className="cartel">
      {lineas.map((l) => (
        <li key={l.nombre}>
          <h3>
            <span style={{ "--ancho": `${Math.min(MAX, Math.max(MIN, 2060 / l.nombre.length)).toFixed(0)}%` } as React.CSSProperties}>
              {l.nombre}
            </span>
          </h3>
          <p>{l.texto}</p>
        </li>
      ))}
    </ul>
  );
}
