"use client";

import * as React from "react";

const llano = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Filtra lo que ya está escrito en la página: sin JavaScript, la tabla sigue completa. */
export function BuscarSimbolo({ total, children }: { total: number; children: React.ReactNode }) {
  const lista = React.useRef<HTMLDivElement>(null);
  const [hallados, setHallados] = React.useState<number | null>(null);
  const abiertos = React.useRef<Set<Element> | null>(null);
  const id = React.useId();

  const buscar = (texto: string) => {
    const palabras = llano(texto).split(/\s+/).filter(Boolean);
    const grupos = [...(lista.current?.querySelectorAll("details") ?? [])];
    if (palabras.length) abiertos.current ??= new Set(grupos.filter((g) => g.open));
    let cuantos = 0;
    for (const g of grupos) {
      let aqui = 0;
      for (const cosa of g.querySelectorAll<HTMLElement>("li, tbody tr")) {
        const dice = llano(cosa.textContent ?? "");
        const va = palabras.every((p) => dice.includes(p));
        cosa.hidden = !va;
        if (va) aqui++;
      }
      g.hidden = !aqui;
      g.open = palabras.length ? aqui > 0 : !!abiertos.current?.has(g);
      cuantos += aqui;
    }
    if (!palabras.length) abiertos.current = null;
    setHallados(palabras.length ? cuantos : null);
  };

  return (
    <>
      <div className="simbolos__busca">
        <label htmlFor={id}>Buscar un símbolo o una etiqueta</label>
        <input id={id} type="search" placeholder="Válvula, PSV, check valve…" autoComplete="off" spellCheck={false} onChange={(e) => buscar(e.target.value)} />
        <p aria-live="polite">{hallados === null ? `${total} símbolos` : hallados === 0 ? "No hay ninguno con ese nombre." : hallados === 1 ? "1 resultado" : `${hallados} resultados`}</p>
      </div>
      <div ref={lista}>{children}</div>
    </>
  );
}
