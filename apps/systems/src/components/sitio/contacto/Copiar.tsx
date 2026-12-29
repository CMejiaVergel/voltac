"use client";

import * as React from "react";

/** Copia un texto y lo confirma en el mismo botón. */
export function Copiar({ texto, children }: { texto: string; children: string }) {
  const [copiado, setCopiado] = React.useState(false);
  const espera = React.useRef(0);
  React.useEffect(() => () => clearTimeout(espera.current), []);

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      clearTimeout(espera.current);
      espera.current = window.setTimeout(() => setCopiado(false), 2000);
    } catch {
      // Sin permiso para copiar, el texto sigue a la vista y se puede seleccionar.
    }
  };

  return (
    <button type="button" className="copiar" onClick={copiar}>
      <span aria-live="polite">{copiado ? "Copiado" : children}</span>
    </button>
  );
}
