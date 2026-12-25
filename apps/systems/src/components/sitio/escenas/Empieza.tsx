"use client";

import { solucion } from "@/content/portafolio";
import { PROCESS_STEPS, serviceName } from "@/content/services";
import { useGuia } from "../motor/guia";
import { Cartel } from "./Cartel";
import { Escena } from "./Escena";
import "./empieza.css";

/** 3:30 p. m. Cómo se empieza. Si la persona ya escogió su pregunta, se le habla solo de esa. */
export function Empieza() {
  const tema = useGuia((g) => g.tema);
  const s = tema ? solucion(tema) : null;
  const pasos = s?.steps ?? PROCESS_STEPS;
  return (
    <Escena id="empieza" className="empieza" tintas="clara">
      <div className="empieza__todo">
        <h2 data-en="0">
          Así se empieza{s && <span> con {s.product ? serviceName(s) : "un programa a la medida"}</span>}
        </h2>
        <div className="empieza__cartel" data-en="0">
          <Cartel key={tema} lineas={pasos.map((p) => ({ nombre: p.time, texto: p.description }))} />
        </div>
      </div>
    </Escena>
  );
}
