"use client";

import * as React from "react";
import Link from "next/link";
import { FOTOS } from "@/content/imagenes";
import { solucion } from "@/content/portafolio";
import { Retrato } from "../Retrato";
import { mezcla, parte, tramo } from "../motor/cuadro";
import { seguirEscena } from "../motor/guia";
import { Escena } from "./Escena";
import { InformeSemanal } from "./InformeSemanal";
import { Respuesta } from "./Respuesta";
import "./informes.css";

const CLAVE = "informes";
const S = solucion(CLAVE);

/** El papel sobre el que escribe el empleado del centro, en fracciones de la foto. */
const PAPEL = { x: 0.478, y: 0.654 };
const ACERCA = 13;

/** 8:30 a. m. La cámara entra en el papel que alguien copia a mano y ahí está el informe, hecho. */
export function Informes() {
  const escena = React.useRef<HTMLElement>(null);
  const oficina = React.useRef<HTMLDivElement>(null);
  const papel = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const seccion = escena.current;
    const o = oficina.current;
    const hoja = papel.current;
    const etapa = seccion?.querySelector<HTMLElement>(".etapa");
    if (!seccion || !o || !hoja || !etapa) return;
    let dx = 0;
    let dy = 0;
    const medir = () => {
      dx = etapa.clientWidth / 2 - (o.offsetLeft + o.offsetWidth * PAPEL.x);
      dy = etapa.clientHeight * 0.46 - (o.offsetTop + o.offsetHeight * PAPEL.y);
    };
    const observador = new ResizeObserver(medir);
    observador.observe(etapa);
    observador.observe(o);
    medir();
    const quitar = seguirEscena(seccion, (a) => {
      if (!a.visible) return;
      const t = parte(a.paso, 0, 1);
      // Acercarse a ritmo parejo es multiplicar, no sumar.
      const escala = Math.pow(ACERCA, t);
      const va = tramo(t, 0, 0.75);
      o.style.transform = `translate3d(${mezcla(0, dx, va).toFixed(1)}px, ${mezcla(0, dy, va).toFixed(1)}px, 0) scale(${escala.toFixed(4)})`;
      o.style.visibility = t >= 1 ? "hidden" : "visible";
      hoja.style.opacity = tramo(t, 0.42, 0.86).toFixed(3);
    });
    return () => {
      quitar();
      observador.disconnect();
    };
  }, []);

  return (
    <Escena ref={escena} id={CLAVE} className="informes" tintas="oscura oscura oscura">
      <div
        ref={oficina}
        className="informes__oficina"
        data-mueve
        style={{ transformOrigin: `${PAPEL.x * 100}% ${PAPEL.y * 100}%` }}
      >
        <Retrato foto={FOTOS.archivo} sizes="(max-aspect-ratio: 11/10) 200vw, 100vw" className="informes__foto" />
      </div>
      <div ref={papel} className="informes__papel" aria-hidden="true" />
      <h2 className="informes__pregunta" data-en="0" data-desde="0">
        {S.question}
      </h2>
      <Respuesta clave={CLAVE} demo={<InformeSemanal />}>
        <p className="invitacion">
          ¿Representa a una cámara de comercio o a un gremio?{" "}
          <Link href={`/cotizar?servicio=${S.slug}`}>Hagamos una sesión gratuita para sus empresas.</Link>
        </p>
      </Respuesta>
    </Escena>
  );
}
