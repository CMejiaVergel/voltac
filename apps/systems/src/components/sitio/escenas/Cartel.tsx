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
    let turno = 0;
    const cuadro = () => new Promise((r) => requestAnimationFrame(r));
    const ajustar = async () => {
      const tope = nombres[0]?.parentElement?.clientWidth ?? 0;
      if (!tope || Math.abs(tope - previo) < 1) return;
      previo = tope;
      const mio = ++turno;
      const poner = (v: number[]) => nombres.forEach((n, i) => n.style.setProperty("--ancho", `${v[i].toFixed(2)}%`));
      const leer = () => nombres.map((n) => n.offsetWidth);
      const bajo = nombres.map(() => MIN);
      const alto = nombres.map(() => MAX);
      poner(bajo);
      let wb = leer();
      await cuadro();
      if (mio !== turno) return;
      poner(alto);
      let wa = leer();
      let x = bajo;
      // Regla falsa: en tres vueltas queda a menos de un píxel. Una por cuadro, para no trabar nada.
      for (let k = 0; k < 3; k++) {
        await cuadro();
        if (mio !== turno) return;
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
    // Se afina al acercarse: hacerlo al abrir le quitaba tiempo a la portada.
    const observador = new ResizeObserver(ajustar);
    const cerca = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        cerca.disconnect();
        void document.fonts.ready.then(() => observador.observe(ul));
      },
      { rootMargin: "120% 0px" },
    );
    cerca.observe(ul);
    return () => {
      turno++;
      cerca.disconnect();
      observador.disconnect();
    };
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
