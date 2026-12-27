"use client";

import * as React from "react";

/** Un control deslizante con su nombre y su valor. */
export function Desliza({ rotulo, valor, dice, min, max, paso = 1, cambiar }: { rotulo: string; valor: number; dice: string; min: number; max: number; paso?: number; cambiar: (v: number) => void }) {
  const id = React.useId();
  return (
    <label className="desliza" htmlFor={id}>
      <span>
        {rotulo} <output htmlFor={id}>{dice}</output>
      </span>
      <input id={id} type="range" min={min} max={max} step={paso} value={valor} aria-valuetext={dice} onChange={(e) => cambiar(Number(e.target.value))} style={{ "--v": (valor - min) / (max - min) } as React.CSSProperties} />
    </label>
  );
}

/** Botones de los que solo uno está escogido. */
export function Escoge<C extends string>({ de, va, cambiar, rotulo }: { de: readonly { clave: C; nombre: string }[]; va: C; cambiar: (c: C) => void; rotulo: string }) {
  return (
    <div className="escoge" role="group" aria-label={rotulo}>
      {de.map((x) => (
        <button key={x.clave} type="button" aria-pressed={x.clave === va} onClick={() => cambiar(x.clave)}>
          {x.nombre}
        </button>
      ))}
    </div>
  );
}

/** El ancho del dibujo, para que la letra mida lo mismo en cualquier pantalla. */
export function useAncho<E extends HTMLElement>(inicial = 720) {
  const caja = React.useRef<E>(null);
  const [ancho, setAncho] = React.useState(inicial);
  React.useLayoutEffect(() => {
    if (!caja.current) return;
    const o = new ResizeObserver(([e]) => setAncho(Math.max(240, Math.round(e.contentRect.width))));
    o.observe(caja.current);
    return () => o.disconnect();
  }, []);
  return [caja, ancho] as const;
}

export const miles = (n: number, decimales = 0) => n.toLocaleString("es-CO", { maximumFractionDigits: decimales, minimumFractionDigits: 0 });
export const cuenta = (n: number, uno: string, varios: string) => `${miles(n)} ${n === 1 ? uno : varios}`;

/** Lo que se toca con el mouse también se toca con el teclado. */
export const tocable = (hacer: () => void) => ({
  role: "button" as const,
  tabIndex: 0,
  onClick: hacer,
  onKeyDown: (e: React.KeyboardEvent) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    hacer();
  },
});

/** Los nombres de las partes. En el celular van en una fila que se corre hasta la escogida. */
export function Partes({ de, va, cambiar, rotulo }: { de: readonly { clave: string; nombre: string; color?: string }[]; va: string | null; cambiar: (c: string) => void; rotulo: string }) {
  const fila = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const f = fila.current;
    const b = f?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (f && b && f.scrollWidth > f.clientWidth) f.scrollTo({ left: b.offsetLeft - f.offsetLeft - (f.clientWidth - b.offsetWidth) / 2, behavior: "smooth" });
  }, [va]);
  return (
    <div ref={fila} className="escoge escoge--fila" role="group" aria-label={rotulo}>
      {de.map((x) => (
        <button key={x.clave} type="button" aria-pressed={x.clave === va} onClick={() => cambiar(x.clave)}>
          {x.color && <i style={{ background: x.color }} />}
          {x.nombre}
        </button>
      ))}
    </div>
  );
}
