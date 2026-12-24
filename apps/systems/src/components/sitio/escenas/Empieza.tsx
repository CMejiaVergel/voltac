"use client";

import Link from "next/link";
import { MAIN_ACTION, PROCESS_STEPS } from "@/content/services";
import { solucion } from "@/content/portafolio";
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
          Así se empieza
          {s && <span>: {s.title.charAt(0).toLowerCase() + s.title.slice(1)}</span>}
        </h2>
        <div className="empieza__cartel" data-en="0">
          <Cartel key={tema} lineas={pasos.map((p) => ({ nombre: p.time, texto: p.description }))} />
        </div>
        <p className="empieza__accion" data-en="0">
          <Link href={s ? `/cotizar?servicio=${s.slug}` : "/cotizar"} className="boton">
            {MAIN_ACTION}
          </Link>
        </p>
      </div>
    </Escena>
  );
}
