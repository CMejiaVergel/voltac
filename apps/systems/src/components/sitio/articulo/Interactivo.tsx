"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import type { ClavePieza } from "@/lib/articulo/piezas";
import { T } from "./T";
import { useALaVista } from "./useALaVista";
import "./interactivos/interactivo.css";

/** Cada pieza baja aparte, cuando el lector se acerca a ella. */
const PIEZAS: Record<ClavePieza, React.ComponentType> = {
  caldera: dynamic(() => import("./interactivos/Caldera"), { ssr: false }),
  "tipos-caldera": dynamic(() => import("./interactivos/TiposCaldera"), { ssr: false }),
  plano: dynamic(() => import("./interactivos/Plano"), { ssr: false }),
  etiqueta: dynamic(() => import("./interactivos/Etiqueta"), { ssr: false }),
  parque: dynamic(() => import("./interactivos/Parque"), { ssr: false }),
  falla: dynamic(() => import("./interactivos/Falla"), { ssr: false }),
  "elegir-mantenimiento": dynamic(() => import("./interactivos/ElegirMantenimiento"), { ssr: false }),
  "cuenta-herramientas": dynamic(() => import("./interactivos/CuentaHerramientas"), { ssr: false }),
  "curva-s": dynamic(() => import("./interactivos/CurvaS"), { ssr: false }),
  "tres-formas": dynamic(() => import("./interactivos/TresFormas"), { ssr: false }),
  carbono: dynamic(() => import("./interactivos/Carbono"), { ssr: false }),
  umbral: dynamic(() => import("./interactivos/Umbral"), { ssr: false }),
  taller: dynamic(() => import("./interactivos/Taller"), { ssr: false }),
};

/** Si la pieza falla o no baja, queda lo que decía, en texto. */
class SiFalla extends React.Component<{ children: React.ReactNode; alFallar: () => void }, { fallo: boolean }> {
  state = { fallo: false };
  static getDerivedStateFromError() {
    return { fallo: true };
  }
  componentDidCatch() {
    this.props.alFallar();
  }
  render() {
    return this.state.fallo ? null : this.props.children;
  }
}

export function Interactivo({ pieza, titulo, pie, alterno }: { pieza: string; titulo: string; pie: string; alterno: string }) {
  const [aqui, cerca] = useALaVista<HTMLElement>("900px", true);
  const [fallo, setFallo] = React.useState(false);
  const id = React.useId();
  const Pieza = PIEZAS[pieza as ClavePieza];
  return (
    <section ref={aqui} className="interactivo" data-pieza={pieza} data-fallo={fallo ? "" : undefined} aria-labelledby={id}>
      <T como="h3" className="interactivo__titulo" id={id} de={titulo} />
      {!fallo && (
        <div className="interactivo__escena">
          {cerca && (
            <SiFalla alFallar={() => setFallo(true)}>
              <Pieza />
            </SiFalla>
          )}
        </div>
      )}
      {pie && <T como="p" className="interactivo__pie" de={pie} />}
      <details className="interactivo__texto" open={fallo || undefined}>
        <summary>Leerlo en texto</summary>
        <div dangerouslySetInnerHTML={{ __html: alterno }} />
      </details>
    </section>
  );
}
