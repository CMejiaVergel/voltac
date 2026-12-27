"use client";

import * as React from "react";
import type { Entrada } from "@/lib/articulo/cuerpo";

/** En qué va la lectura. En pantallas anchas acompaña al texto; en el celular se abre y se cierra. */
export function Indice({ entradas }: { entradas: Entrada[] }) {
  const [va, setVa] = React.useState("");

  React.useEffect(() => {
    const titulos = entradas.map((e) => document.getElementById(e.id)).filter((e): e is HTMLElement => !!e);
    if (!titulos.length) return;
    let pedido = 0;
    const mirar = () => {
      pedido = 0;
      const linea = window.innerHeight * 0.32;
      setVa(titulos.findLast((t) => t.getBoundingClientRect().top < linea)?.id ?? "");
    };
    const pedir = () => {
      pedido ||= requestAnimationFrame(mirar);
    };
    mirar();
    window.addEventListener("scroll", pedir, { passive: true });
    window.addEventListener("resize", pedir);
    return () => {
      cancelAnimationFrame(pedido);
      window.removeEventListener("scroll", pedir);
      window.removeEventListener("resize", pedir);
    };
  }, [entradas]);

  const lista = (
    <ol>
      {entradas.map((e) => (
        <li key={e.id}>
          <a href={`#${e.id}`} aria-current={e.id === va ? "true" : undefined}>
            {e.texto}
          </a>
        </li>
      ))}
    </ol>
  );
  return (
    <>
      <div className="indice">
        <nav aria-label="En este artículo">
          <p>En este artículo</p>
          {lista}
        </nav>
      </div>
      <details
        className="indice-corto"
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("a")) e.currentTarget.open = false;
        }}
      >
        <summary>En este artículo</summary>
        {lista}
      </details>
    </>
  );
}
