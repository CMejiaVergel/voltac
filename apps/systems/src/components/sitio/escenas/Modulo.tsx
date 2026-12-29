"use client";

import * as React from "react";
import { solucion } from "@/content/portafolio";
import { useAqui } from "../motor/guia";
import { MarcaQuantycs } from "../vistazos/MarcaQuantycs";
import { usePasos } from "../vistazos/pasos";
import "./modulo.css";

/**
 * Cómo responde un módulo: qué se logra, un vistazo a la pantalla y los tres pasos.
 *
 * Los pasos van a la par con la pantalla: se cuentan solos la primera vez y después
 * se pueden tocar. «Me interesa» no saca a nadie de la página: sigue el mismo camino,
 * ya sin los otros módulos, hasta la conversación.
 */
export function Modulo({
  clave,
  en,
  titular,
  desde,
  cada: dura,
  ventana,
}: {
  clave: string;
  /** Parada en la que se lee. */
  en: number;
  /** En qué punto del viaje aparecen el titular y la pantalla, de 0 a 1. */
  titular?: number;
  desde?: number;
  /** Lo que dura cada paso cuando se cuentan solos, en milisegundos. */
  cada?: number;
  ventana: (paso: number) => React.ReactNode;
}) {
  const s = solucion(clave);
  const pasos = s.how ?? [];
  const { paso, solo, escoger, cada } = usePasos(useAqui(clave, en), { cada: dura });
  return (
    <div className="modulo" data-modulo={clave}>
      <div className="modulo__dice" data-en={en} data-desde={titular}>
        {s.product && <MarcaQuantycs modulo={s.product} />}
        <h3>{s.answer}</h3>
      </div>
      <div className="modulo__ventana" data-en={en} data-desde={desde}>
        {ventana(paso)}
      </div>
      <div className="modulo__como" data-en={en}>
        <ol className="pasos" style={{ "--cada": `${cada}ms` } as React.CSSProperties}>
          {pasos.map((p, i) => (
            <li key={p.verb}>
              <button type="button" aria-pressed={i === paso} data-corre={solo && i === paso ? "" : undefined} onClick={() => escoger(i)}>
                <strong>{p.verb}</strong> <span>{p.text}</span>
              </button>
            </li>
          ))}
        </ol>
        <p className="pasos__texto" aria-live="polite">
          {pasos[paso]?.text}
        </p>
        <div className="modulo__sigue">
          <a href="#empieza" data-tema={clave} className="boton">
            Me interesa
          </a>
          {s.proof && <p>{s.proof}</p>}
        </div>
      </div>
    </div>
  );
}
