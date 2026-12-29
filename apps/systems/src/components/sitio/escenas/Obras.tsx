"use client";

import * as React from "react";
import { FOTOS } from "@/content/imagenes";
import { solucion } from "@/content/portafolio";
import { Retrato } from "../Retrato";
import { parte } from "../motor/cuadro";
import { seguirEscena } from "../motor/guia";
import { AL_COMENZAR, VistaProyectos } from "../vistazos/VistaProyectos";
import { Escena } from "./Escena";
import { Frente } from "./Frente";
import { Modulo } from "./Modulo";
import "./obras.css";

const CLAVE = "obras";
/** En dos renglones: la tela tiene espacio a la izquierda de la persona. */
const PREGUNTA = solucion(CLAVE).question.replace(" la ", "\nla ");

/** 12:00 m. Tres personas y tres telas: quien pregunta, quien reporta desde la obra y quien ve cómo va. */
export function Obras() {
  const escena = React.useRef<HTMLElement>(null);
  const telas = React.useRef<(HTMLDivElement | null)[]>([]);
  // Lo que se marca en la obra es lo mismo que se ve en la oficina.
  const [hechas, setHechas] = React.useState(AL_COMENZAR);

  React.useEffect(() => {
    const seccion = escena.current;
    if (!seccion) return;
    const t = telas.current;
    let ancho = 0;
    const medida = new ResizeObserver(([e]) => (ancho = e.contentRect.width));
    medida.observe(seccion);
    // En píxeles enteros los bordes quedan limpios y la gráfica trabaja menos.
    const correr = (el: Element | null | undefined, x: number) => {
      if (el) (el as HTMLElement).style.transform = `translate3d(${Math.round(x * ancho)}px, 0, 0)`;
    };
    const quitar = seguirEscena(seccion, (a) => {
      if (!a.visible) return;
      const p = [1, parte(a.paso, 0, 1), parte(a.paso, 1, 2), 0];
      for (let i = 0; i < 3; i++) {
        // La tela entra desde la derecha y su contenido llega un poco después; la anterior se queda atrás.
        if (i) correr(t[i], 1 - p[i]);
        correr(t[i]?.firstElementChild, -(1 - p[i]) * 0.62 - p[i + 1] * 0.22);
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
    <Escena ref={escena} id={CLAVE} className="obras" tintas="oscura clara oscura">
      <div ref={tela(0)} className="tela tela--rosa" data-mueve>
        <div className="tela__dentro" data-mueve>
          <Retrato foto={FOTOS.carpeta} sizes="(max-aspect-ratio: 11/10) 80vw, 45vw" className="persona persona--derecha" />
          <h2 className="obras__pregunta">{PREGUNTA}</h2>
        </div>
      </div>
      <div ref={tela(1)} className="tela tela--roja" data-mueve>
        <div className="tela__dentro" data-mueve>
          <Retrato foto={FOTOS.inspeccion} sizes="(max-aspect-ratio: 11/10) 100vw, 55vw" className="persona persona--izquierda" />
          <div className="obras__frente">
            <h3 data-en="1" style={{ "--i": 1 } as React.CSSProperties}>
              Cada frente sube su avance y sus fotos.
            </h3>
            <div data-en="1" style={{ "--i": 2 } as React.CSSProperties}>
              <Frente hechas={hechas} cambiar={setHechas} />
            </div>
          </div>
        </div>
      </div>
      <div ref={tela(2)} className="tela tela--amarilla" data-mueve>
        <div className="tela__dentro" data-mueve>
          <Retrato foto={FOTOS.tableta} sizes="(max-aspect-ratio: 11/10) 90vw, 45vw" className="persona persona--derecha" />
          <Modulo clave={CLAVE} en={2} ventana={(paso) => <VistaProyectos paso={paso} tactil hechas={hechas} cambiar={setHechas} />} />
        </div>
      </div>
    </Escena>
  );
}
