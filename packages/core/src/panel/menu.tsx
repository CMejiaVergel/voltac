import type * as React from "react";

/**
 * Cómo se arma el menú del panel. Las entradas las pone cada marca.
 *
 * Una entrada con `ramas` reúne varias pantallas, y cada una conserva su color. Las cuatro
 * primeras son las que quedan a un pulgar en el celular.
 */
export interface Rama {
  label: string;
  href: string;
  icono: React.ReactNode;
}
export interface Entrada extends Rama {
  corto: string;
  ramas?: Rama[];
}

/** El menú de una persona: solo lo que puede abrir, y una entrada con ramas lleva a la primera que le sirva. */
export function menuDe(menu: Entrada[], puede: (href: string) => boolean): Entrada[] {
  return menu.flatMap((e) => {
    if (!e.ramas) return puede(e.href) ? [e] : [];
    const ramas = e.ramas.filter((r) => puede(r.href));
    return ramas.length ? [{ ...e, href: ramas[0].href, ramas }] : [];
  });
}

const dentroDe = (ruta: string, href: string) => (href === "/admin" ? ruta === "/admin" : ruta === href || ruta.startsWith(`${href}/`));

/** En qué entrada y en qué rama se está. */
export function dondeEsta(menu: Entrada[], ruta: string): { entrada?: Entrada; rama?: Rama } {
  for (const entrada of menu) {
    const rama = entrada.ramas?.find((r) => dentroDe(ruta, r.href));
    if (rama || (!entrada.ramas && dentroDe(ruta, entrada.href))) return { entrada, rama };
  }
  return {};
}
