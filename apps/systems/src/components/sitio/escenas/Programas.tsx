"use client";

import * as React from "react";
import Link from "next/link";
import { FOTOS } from "@/content/imagenes";
import { SERVICES } from "@/content/services";
import { Retrato } from "../Retrato";
import { Rotulo } from "../Rotulo";
import { tramo } from "../motor/cuadro";
import { hayMovimiento, seguirRecorrido } from "../motor/recorrido";
import "./programas.css";

const SERVICIO = SERVICES.find((s) => s.slug === "programas-y-aplicaciones-a-la-medida")!;

const REVISION = ["Costuras y cinta", "Argollas", "Hebillas", "Etiqueta legible"];

/** Aplicación de campo: se marca con el dedo y, al terminar, aparece la firma. */
function Inspeccion() {
  const [hechas, setHechas] = React.useState<boolean[]>([true, true, false, false]);
  const listas = hechas.filter(Boolean).length;
  const completa = listas === hechas.length;
  return (
    <div className="app" data-completa={completa ? "si" : undefined}>
      <p className="app__titulo">
        Inspección de arnés <small>AR 014</small>
      </p>
      <div className="app__avance" aria-hidden="true">
        <span style={{ transform: `scaleX(${listas / hechas.length})` }} />
      </div>
      <ul className="app__lista">
        {REVISION.map((r, i) => (
          <li key={r}>
            <label>
              <input
                type="checkbox"
                checked={hechas[i]}
                onChange={() => setHechas((h) => h.map((x, j) => (j === i ? !x : x)))}
              />
              <span>{r}</span>
            </label>
          </li>
        ))}
      </ul>
      <div className="app__firma" aria-live="polite">
        <p>{completa ? "Inspección completa y firmada" : `${listas} de ${hechas.length} revisados`}</p>
        <svg viewBox="0 0 220 56" aria-hidden="true">
          <path
            pathLength={1}
            d="M8 40c14-30 24-34 22-14-2 16-14 26-14 14 0-10 26-22 34-20-6 6-10 20 0 18 8-2 10-14 16-16-4 10-2 16 6 12 8-4 8-24 16-30-6 18-14 38-6 38s14-22 22-22-2 18 8 14c8-4 6-12 14-14 6-2 4 12 14 10 12-2 26-10 60-18"
          />
        </svg>
      </div>
      <p className="app__nota">Datos de ejemplo.</p>
    </div>
  );
}

const ORDENES = [
  { id: "OT 218", tarea: "Cambio de sello, bomba 3", lugar: "Taller", cerrada: false },
  { id: "OT 219", tarea: "Revisión de extintores", lugar: "Bodega 2", cerrada: false },
  { id: "OT 220", tarea: "Calibración de balanza", lugar: "Planta", cerrada: false },
  { id: "OT 215", tarea: "Engrase de puente grúa", lugar: "Patio", cerrada: true },
];

/** Sistema interno: filtrar y cerrar órdenes de trabajo. */
function Ordenes() {
  const [ordenes, setOrdenes] = React.useState(ORDENES);
  const [filtro, setFiltro] = React.useState<"todas" | "abiertas" | "cerradas">("todas");
  const abiertas = ordenes.filter((o) => !o.cerrada).length;
  const ver = ordenes.filter((o) => filtro === "todas" || o.cerrada === (filtro === "cerradas"));
  return (
    <div className="app">
      <p className="app__titulo">
        Órdenes de trabajo <small>{abiertas === 1 ? "1 abierta" : `${abiertas} abiertas`}</small>
      </p>
      <div className="app__filtros" role="group" aria-label="Filtrar órdenes">
        {(["todas", "abiertas", "cerradas"] as const).map((f) => (
          <button key={f} type="button" aria-pressed={filtro === f} onClick={() => setFiltro(f)}>
            {f[0].toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>
      <ul className="app__ordenes">
        {ver.map((o) => (
          <li key={o.id} data-cerrada={o.cerrada ? "si" : undefined}>
            <span className="app__orden">
              <strong>{o.tarea}</strong>
              <small>
                {o.id}, {o.lugar.toLowerCase()}
              </small>
            </span>
            <button
              type="button"
              onClick={() => setOrdenes((x) => x.map((y) => (y.id === o.id ? { ...y, cerrada: !y.cerrada } : y)))}
            >
              {o.cerrada ? "Reabrir" : "Cerrar"}
              <span className="solo-lector"> la orden {o.id}</span>
            </button>
          </li>
        ))}
        {ver.length === 0 && <li className="app__vacio">No hay órdenes {filtro}.</li>}
      </ul>
      <p className="app__nota">Datos de ejemplo.</p>
    </div>
  );
}

export function Programas() {
  const pista = React.useRef<HTMLDivElement>(null);
  const telas = React.useRef<(HTMLDivElement | null)[]>([]);

  React.useEffect(() => {
    if (!pista.current || !hayMovimiento()) return;
    const t = telas.current;
    let activa = -1;
    let ancho = pista.current.offsetWidth;
    const medida = new ResizeObserver(([e]) => (ancho = e.contentRect.width));
    medida.observe(pista.current);
    // En píxeles enteros los bordes quedan limpios y la gráfica trabaja menos.
    const correr = (el: HTMLElement, parte: number) =>
      (el.style.transform = `translate3d(${Math.round(parte * ancho)}px, 0, 0)`);
    const quitar = seguirRecorrido(pista.current, (r) => {
      if (!r.cerca) return;
      const pasos = [tramo(r.avance, 0.14, 0.44), tramo(r.avance, 0.6, 0.9)];
      for (let i = 1; i < 3; i++) {
        const tela = t[i];
        if (!tela) continue;
        const p = pasos[i - 1];
        // La tela entra desde la derecha y su contenido llega un poco después.
        correr(tela, 1 - p);
        correr(tela.firstElementChild as HTMLElement, -(1 - p) * 0.62);
        tela.style.visibility = p <= 0 ? "hidden" : "visible";
        const anterior = t[i - 1]?.firstElementChild as HTMLElement | null;
        if (anterior && (i > 1 ? pasos[i - 2] >= 1 : true)) {
          correr(anterior, -p * 0.22);
        }
      }
      const cual = pasos[1] > 0.5 ? 2 : pasos[0] > 0.5 ? 1 : 0;
      if (cual !== activa) {
        activa = cual;
        t.forEach((el, i) => el?.toggleAttribute("inert", i !== cual));
      }
    });
    return () => {
      quitar();
      medida.disconnect();
    };
  }, []);

  const tela = (i: number) => (el: HTMLDivElement | null) => {
    telas.current[i] = el;
  };

  return (
    <section className="programas" id="programas" data-momento="programas">
      <div ref={pista} className="programas__pista">
        <div className="programas__fijo">
          <div ref={tela(0)} className="tela tela--rosa">
            <div className="tela__dentro">
              <Rotulo id="programas">{SERVICIO.title}</Rotulo>
              <Retrato foto={FOTOS.carpeta} sizes="(max-aspect-ratio: 11/10) 80vw, 45vw" className="persona persona--derecha" />
              <blockquote className="cita">{SERVICIO.quote}</blockquote>
            </div>
          </div>
          <div ref={tela(1)} className="tela tela--roja">
            <div className="tela__dentro">
              <Retrato
                foto={FOTOS.inspeccion}
                sizes="(max-aspect-ratio: 11/10) 100vw, 60vw"
                className="persona persona--izquierda"
              />
              <h3>{SERVICIO.practice[2]}</h3>
              <Inspeccion />
            </div>
          </div>
          <div ref={tela(2)} className="tela tela--amarilla">
            <div className="tela__dentro">
              <Retrato
                foto={FOTOS.tableta}
                sizes="(max-aspect-ratio: 11/10) 90vw, 55vw"
                className="persona persona--derecha"
              />
              <h3>{SERVICIO.practice[0]}</h3>
              <Ordenes />
            </div>
          </div>
        </div>
      </div>
      <div className="programas__practica">
        <ul>
          {[1, 3, 4, 5].map((i) => (
            <li key={i}>{SERVICIO.practice[i]}</li>
          ))}
        </ul>
        <Link href={`/servicios#${SERVICIO.slug}`} className="enlace">
          Ver en detalle
        </Link>
      </div>
    </section>
  );
}
