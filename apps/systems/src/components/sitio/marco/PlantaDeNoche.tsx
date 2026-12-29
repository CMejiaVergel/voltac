"use client";

import * as React from "react";
import { FOTOS } from "@/content/imagenes";
import { Retrato } from "../Retrato";

/** De qué parte a qué parte de la foto va cada sector y en qué momento prende. */
const SECTORES = [
  { x: 42, ancho: 26, espera: 150 },
  { x: 62, ancho: 24, espera: 620 },
  { x: 80, ancho: 24, espera: 980 },
  { x: 14, ancho: 32, espera: 1420 },
  { x: -4, ancho: 24, espera: 1760 },
];

/** La planta prende las luces por sectores cuando aparece. Son capas negras que se apagan. */
export function PlantaDeNoche() {
  const caja = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const el = caja.current;
    if (!el) return;
    const vista = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        const img = el.querySelector("img");
        void (img?.decode() ?? Promise.resolve()).catch(() => undefined).then(() => (el.dataset.encendida = "si"));
        vista.disconnect();
      },
      { threshold: 0.35 },
    );
    vista.observe(el);
    return () => vista.disconnect();
  }, []);

  return (
    <div ref={caja} className="planta-noche">
      <Retrato foto={FOTOS.noche} sizes="(max-width: 900px) 175vw, 100vw" />
      {SECTORES.map((s) => (
        <span
          key={s.x}
          aria-hidden="true"
          style={{ left: `${s.x}%`, width: `${s.ancho}%`, animationDelay: `${s.espera}ms` }}
        />
      ))}
    </div>
  );
}
