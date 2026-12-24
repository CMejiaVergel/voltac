"use client";

import * as React from "react";
import { useAqui } from "../motor/guia";
import { hayMovimiento } from "../motor/modo";

/** Cuánto pesa cada parte en el avance del frente. */
export const TAREAS = [
  ["Excavación", 22],
  ["Acero", 28],
  ["Formaleta", 22],
  ["Fundida", 28],
] as const;

export const avanceDe = (hechas: boolean[]) => TAREAS.reduce((suma, [, peso], i) => suma + (hechas[i] ? peso : 0), 0);

function FotoDeHoy({ children }: { children: React.ReactNode }) {
  return (
    <figure className="hoy">
      <picture>
        <source type="image/avif" srcSet="/sitio/losa/avance-520.avif" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/sitio/losa/avance-520.webp" width={520} height={338} alt="La cuadrilla sobre la losa, vista desde arriba" loading="lazy" decoding="async" />
      </picture>
      <figcaption>{children}</figcaption>
    </figure>
  );
}

/** Lo que marca la cuadrilla desde el celular. */
export function Frente({ hechas, cambiar }: { hechas: boolean[]; cambiar: React.Dispatch<React.SetStateAction<boolean[]>> }) {
  const avance = avanceDe(hechas);
  const aqui = useAqui("obras", 1);
  const visto = React.useRef(false);
  const [foto, setFoto] = React.useState(true);

  // La primera vez, alguien termina la formaleta y sube la foto mientras se mira.
  React.useEffect(() => {
    if (!aqui || visto.current || !hayMovimiento()) return;
    cambiar([true, true, false, false]);
    setFoto(false);
    const marca = (i: boolean) => cambiar((h) => [h[0], h[1], i, h[3]]);
    const relojes = [
      window.setTimeout(() => {
        visto.current = true;
        marca(true);
      }, 1500),
      window.setTimeout(() => setFoto(true), 2100),
    ];
    return () => {
      relojes.forEach((r) => window.clearTimeout(r));
      setFoto(true);
      if (!visto.current) marca(true);
    };
  }, [aqui, cambiar]);

  return (
    <div className="app" data-foto={foto ? "si" : "no"}>
      <p className="app__titulo">
        Frente norte <output>{avance} %</output>
      </p>
      <div className="app__avance" aria-hidden="true">
        <span style={{ transform: `scaleX(${avance / 100})` }} />
      </div>
      <ul className="app__lista">
        {TAREAS.map(([tarea], i) => (
          <li key={tarea}>
            <label>
              <input
                type="checkbox"
                checked={hechas[i]}
                onChange={() => {
                  visto.current = true;
                  cambiar((h) => h.map((x, j) => (j === i ? !x : x)));
                }}
              />
              <span>{tarea}</span>
            </label>
          </li>
        ))}
      </ul>
      <FotoDeHoy>
        <strong>Foto de hoy</strong> 11:05&nbsp;a.&nbsp;m.
      </FotoDeHoy>
      <p className="ejemplo">Datos de ejemplo</p>
    </div>
  );
}

/** Lo mismo, visto por el cliente de la obra. */
export function VistaCliente({ avance }: { avance: number }) {
  return (
    <div className="app app--cliente">
      <p className="app__titulo">Avance de esta semana</p>
      <dl>
        {(
          [
            ["Frente norte", avance],
            ["Frente sur", 41],
            ["Cubierta", 18],
          ] as const
        ).map(([frente, valor], i) => (
          <div key={frente} style={{ "--p": valor / 100, "--k": i } as React.CSSProperties}>
            <dt>{frente}</dt>
            <dd>{valor} %</dd>
          </div>
        ))}
      </dl>
      <FotoDeHoy>
        <strong>Frente norte</strong> Hoy, 11:05&nbsp;a.&nbsp;m.
      </FotoDeHoy>
      <p className="app__visto">Su cliente lo vio hoy a las 11:20&nbsp;a.&nbsp;m.</p>
      <p className="ejemplo">Datos de ejemplo</p>
    </div>
  );
}
