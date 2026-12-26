"use client";

import * as React from "react";
import { Hojas, Ventana, type PropsVista } from "./Ventana";

/** Cuánto pesa cada parte en el avance del frente, y en qué semanas va. */
export const TAREAS = [
  { nombre: "Excavación", peso: 22, desde: 0, hasta: 0.27, quien: "Jairo M." },
  { nombre: "Acero", peso: 28, desde: 0.2, hasta: 0.55, quien: "Luis R." },
  { nombre: "Formaleta", peso: 22, desde: 0.46, hasta: 0.76, quien: "Marta P." },
  { nombre: "Fundida", peso: 28, desde: 0.7, hasta: 1, quien: "Jairo M." },
] as const;

/** Lo que decía el cronograma para hoy. */
const DEBERIA = 81;
const DIAS_POR_PUNTO = 7 / 9;
const dias = (n: number) => (n === 1 ? "1 día" : `${n} días`);

export const AL_COMENZAR = [true, true, true, false];
export const avanceDe = (hechas: boolean[]) => TAREAS.reduce((suma, t, i) => suma + (hechas[i] ? t.peso : 0), 0);

/** Lo que marca la cuadrilla desde el celular. Sin `cambiar` solo se mira. */
export function Reporte({ hechas, cambiar }: { hechas: boolean[]; cambiar?: (hechas: boolean[]) => void }) {
  const avance = avanceDe(hechas);
  return (
    <div className="reporte">
      <p className="orden__titulo">
        <strong>Frente norte</strong> <output>{avance}&nbsp;%</output>
      </p>
      <div className="riel" aria-hidden="true">
        <i style={{ transform: `scaleX(${avance / 100})` }} />
      </div>
      <ul>
        {TAREAS.map((t, i) => (
          <li key={t.nombre}>
            <label>
              <input
                type="checkbox"
                checked={hechas[i]}
                disabled={!cambiar}
                onChange={() => cambiar?.(hechas.map((x, j) => (j === i ? !x : x)))}
              />
              <span>{t.nombre}</span>
            </label>
          </li>
        ))}
      </ul>
      <figure className="reporte__foto">
        <picture>
          <source type="image/avif" srcSet="/sitio/losa/avance-520.avif" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/sitio/losa/avance-520.webp" width={520} height={338} alt="La cuadrilla sobre la losa, vista desde arriba" loading="lazy" decoding="async" />
        </picture>
        <figcaption>
          <strong>Foto de hoy</strong> <span className="reporte__desde">Subida desde la obra, </span>11:05&nbsp;a.&nbsp;m.
        </figcaption>
      </figure>
    </div>
  );
}

/** ¿Cómo va la obra? Se planea, se reporta desde el celular y se compara. */
export function VistaProyectos({
  paso,
  tactil = false,
  hechas = AL_COMENZAR,
  cambiar,
}: PropsVista & { hechas?: boolean[]; cambiar?: (hechas: boolean[]) => void }) {
  const avance = avanceDe(hechas);
  const atraso = Math.max(0, Math.round((DEBERIA - avance) * DIAS_POR_PUNTO));
  // De los días perdidos, más o menos la mitad son de lluvia.
  const lluvia = Math.ceil(atraso * 0.55);
  return (
    <Ventana modulo="Projects" paso={paso} className="ventana--proyectos">
      <Hojas paso={paso}>
        <div className="cronograma">
          <p className="orden__titulo">
            <strong>Frente norte</strong> <span>8 semanas</span>
          </p>
          <ul>
            {TAREAS.map((t, i) => (
              <li key={t.nombre} style={{ "--de": t.desde, "--a": t.hasta, "--i": i } as React.CSSProperties}>
                <span>
                  {t.nombre} <em>{t.quien}</em>
                </span>
                <i aria-hidden="true" />
              </li>
            ))}
          </ul>
        </div>

        <Reporte hechas={hechas} cambiar={tactil ? cambiar : undefined} />

        <div className="compara">
          <p className="compara__dice" data-bien={atraso ? undefined : ""}>
            {atraso ? `Va ${dias(atraso)} atrasada` : "Va al día"}
          </p>
          <dl className="compara__barras">
            <div style={{ "--p": DEBERIA / 100 } as React.CSSProperties}>
              <dt>Debería ir en</dt>
              <dd>{DEBERIA}&nbsp;%</dd>
            </div>
            <div style={{ "--p": avance / 100 } as React.CSSProperties} data-va={atraso ? "mal" : "bien"}>
              <dt>Va en</dt>
              <dd>{avance}&nbsp;%</dd>
            </div>
          </dl>
          <dl className="datos datos--dos">
            <div>
              <dt>Por lluvia</dt>
              <dd>{dias(lluvia)}</dd>
            </div>
            <div>
              <dt>Por material</dt>
              <dd>{dias(atraso - lluvia)}</dd>
            </div>
          </dl>
          <p className="compara__cliente">Reporte para su cliente, sin costos: listo para enviar.</p>
        </div>
      </Hojas>
    </Ventana>
  );
}
