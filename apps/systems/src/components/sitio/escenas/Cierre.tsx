"use client";

import * as React from "react";
import Link from "next/link";
import { FOTOS } from "@/content/imagenes";
import { solucion } from "@/content/portafolio";
import { MAIN_ACTION, OPENING_QUESTION } from "@/content/services";
import { guardarPregunta } from "../contacto/pregunta";
import { useGuia } from "../motor/guia";
import { Retrato } from "../Retrato";
import { Escena } from "./Escena";
import "./cierre.css";

/** 5:40 p. m. Se acaba el turno a tiempo. Aquí la pregunta la hace la página. */
export function Cierre() {
  const tema = useGuia((g) => g.tema);
  const s = tema ? solucion(tema) : null;
  const [escrito, setEscrito] = React.useState<string | null>(null);
  // Si llegó por una pregunta, esa ya es su respuesta.
  const texto = escrito ?? s?.question ?? "";
  return (
    <Escena id="cierre" className="cierre" tintas="clara">
      <Retrato foto={FOTOS.salida} sizes="(max-aspect-ratio: 11/10) 190vw, max(100vw, 150vh)" className="cierre__foto" />
      <div className="cierre__sombra" aria-hidden="true" />
      <div className="cierre__texto">
        <h2 id="cierre-pregunta" data-en="0">
          {OPENING_QUESTION}
        </h2>
        <div className="cierre__campo" data-en="0" style={{ "--i": 1 } as React.CSSProperties}>
          <textarea
            aria-labelledby="cierre-pregunta"
            rows={2}
            maxLength={1500}
            autoComplete="off"
            placeholder="Escríbalo como lo pregunta."
            value={texto}
            onChange={(e) => setEscrito(e.target.value)}
          />
          <p>
            {s?.steps
              ? `Son 30 minutos. ${s.steps[0].description}`
              : "Cuéntenoslo. En 30 minutos ve algo parecido funcionando y sale con un precio y una fecha."}
          </p>
          <div className="acciones">
            <Link href={s ? `/cotizar?servicio=${s.slug}` : "/cotizar"} className="boton" onClick={() => guardarPregunta(texto)}>
              {MAIN_ACTION}
            </Link>
            {s && (
              <a href="#preguntas" className="enlace">
                Ver las otras preguntas
              </a>
            )}
          </div>
        </div>
      </div>
    </Escena>
  );
}
