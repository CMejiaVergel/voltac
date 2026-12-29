"use client";

import * as React from "react";
import { hayMovimiento } from "../motor/modo";

/**
 * Lleva los tres pasos de «Cómo funciona» a la par con la pantalla.
 *
 * La primera vez que se llega a la escena se cuentan solos, uno tras otro, y se
 * quedan en el último. Si la persona toca uno, de ahí en adelante manda ella.
 */
export function usePasos(aqui: boolean, { espera = 1500, cada = 3600, total = 3 } = {}) {
  const ultimo = total - 1;
  const [paso, setPaso] = React.useState(ultimo);
  const [solo, setSolo] = React.useState(false);
  const visto = React.useRef(false);
  const relojes = React.useRef<number[]>([]);
  const callar = () => relojes.current.forEach((r) => window.clearTimeout(r));

  React.useEffect(() => {
    if (!aqui || visto.current || !hayMovimiento()) return;
    setPaso(0);
    setSolo(true);
    relojes.current = Array.from({ length: ultimo }, (_, i) =>
      window.setTimeout(() => {
        setPaso(i + 1);
        if (i + 1 < ultimo) return;
        visto.current = true;
        setSolo(false);
      }, espera + cada * (i + 1)),
    );
    return () => {
      callar();
      setSolo(false);
      // Si se fue antes de tiempo, al volver se cuenta otra vez.
      if (!visto.current) setPaso(ultimo);
    };
  }, [aqui, cada, espera, ultimo]);

  const escoger = (i: number) => {
    visto.current = true;
    callar();
    setSolo(false);
    setPaso(i);
  };
  return { paso, solo, escoger, cada, espera };
}
