"use client";

import * as React from "react";
import { TEMAS, TONOS, type ClaveTema } from "@/lib/articulo/tonos";
import { MarcaQuantycs } from "../vistazos/MarcaQuantycs";
import { usePasos } from "../vistazos/pasos";
import { VistaMantenimiento } from "../vistazos/VistaMantenimiento";
import { VistaPlanta } from "../vistazos/VistaPlanta";
import { VistaPlano } from "../vistazos/VistaPlano";
import { AL_COMENZAR, VistaProyectos } from "../vistazos/VistaProyectos";
import { VistaTools } from "../vistazos/VistaTools";
import { useALaVista } from "./useALaVista";
import { T } from "./T";
import "../escenas/modulo.css";
import "./vistazo.css";

function Obra({ paso }: { paso: number }) {
  const [hechas, cambiar] = React.useState(AL_COMENZAR);
  return <VistaProyectos paso={paso} tactil hechas={hechas} cambiar={cambiar} />;
}

const VENTANAS: Partial<Record<string, (paso: number) => React.ReactNode>> = {
  planta: (paso) => <VistaPlanta paso={paso} tactil />,
  mantenimiento: (paso) => <VistaMantenimiento paso={paso} tactil />,
  herramientas: (paso) => <VistaTools paso={paso} tactil />,
  obras: (paso) => <Obra paso={paso} />,
};

/**
 * Cómo ayuda el programa con lo que cuenta el artículo.
 *
 * Es la misma ventana de la portada, con los pasos escritos para este tema. No lleva botón:
 * quien está leyendo todavía no ha terminado, y la salida está al final.
 */
export function Vistazo({ id, modulo, vistazo, titulo, texto, pasos }: { id?: string; modulo: string; vistazo: string; titulo: string; texto: string; pasos: { verbo: string; texto: string }[] }) {
  const tema = TEMAS[modulo as ClaveTema] ?? TEMAS.planta;
  const tono = TONOS[tema.tono];
  const ventana = vistazo === "plano" ? (p: number) => <VistaPlano paso={p} /> : vistazo === "modulo" ? VENTANAS[modulo] : undefined;
  const total = vistazo === "plano" ? 4 : 3;
  const [aqui, ve] = useALaVista<HTMLElement>("-38% 0px -30% 0px");
  const { paso, solo, escoger, cada } = usePasos(ve && !!ventana, { total, espera: 900, cada: 4400 });
  const lista = ventana ? pasos.slice(0, total) : pasos;

  return (
    <section ref={aqui} className="vistazo" data-solo-texto={ventana ? undefined : ""} style={{ "--fondo": tono.fondo, "--tinta-v": tono.tinta } as React.CSSProperties} aria-labelledby={id}>
      <div className="vistazo__dice">
        {tema.modulo && <MarcaQuantycs modulo={tema.modulo} />}
        <T como="h2" id={id} de={titulo} />
        <div className="vistazo__texto" dangerouslySetInnerHTML={{ __html: texto }} />
      </div>
      {ventana && <div className="vistazo__ventana">{ventana(paso)}</div>}
      <div className="vistazo__como">
        {ventana ? (
          <>
            <ol className="pasos" style={{ "--cada": `${cada}ms`, "--cuantos": total } as React.CSSProperties}>
              {lista.map((p, i) => (
                <li key={i}>
                  <button type="button" aria-pressed={i === paso} data-corre={solo && i === paso ? "" : undefined} onClick={() => escoger(i)}>
                    <T como="strong" de={p.verbo} /> <T de={p.texto} />
                  </button>
                </li>
              ))}
            </ol>
            <T como="p" className="pasos__texto" de={lista[paso]?.texto ?? ""} />
          </>
        ) : (
          <ol className="vistazo__lista">
            {lista.map((p, i) => (
              <li key={i}>
                <T como="h3" de={p.verbo} />
                <T como="p" de={p.texto} />
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
