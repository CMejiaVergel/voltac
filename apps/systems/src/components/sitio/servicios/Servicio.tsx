import Link from "next/link";
import { FOTOS, type Foto } from "@/content/imagenes";
import type { Entrada } from "@/content/portafolio";
import { Retrato } from "../Retrato";

const MITAD = "(max-width: 1000px) 100vw, 46vw";

/** Qué foto acompaña a cada servicio. El encuadre de cada una está en `servicios.css`. */
const FOTO: Record<string, { foto: Foto; sizes: string }> = {
  diagnostico: { foto: FOTOS.equipo, sizes: MITAD },
  automatizacion: { foto: FOTOS.archivo, sizes: "100vw" },
  operaciones: { foto: FOTOS.tubo, sizes: "(max-width: 1000px) 170vw, 110vw" },
  programas: { foto: FOTOS.inspeccion, sizes: MITAD },
  informacion: { foto: FOTOS.muro, sizes: "100vw" },
  presencia: { foto: FOTOS.reloj, sizes: "(max-width: 1000px) 120vw, 90vw" },
  atencion: { foto: FOTOS.noche, sizes: "100vw" },
};

/** «Derecho: elaboración de…» se lee mejor con el área en su propia columna. */
function partir(texto: string) {
  const m = texto.match(/^([^:.]{3,32}:) (.+)$/);
  return m ? { area: m[1], resto: m[2] } : { area: null, resto: texto };
}

export function Servicio({ clave, servicio }: Entrada) {
  const { foto, sizes } = FOTO[clave];
  return (
    <article id={servicio.slug} className={`servicio servicio--${clave}`} data-luego="">
      <div className="servicio__foto">
        <Retrato foto={foto} sizes={sizes} />
      </div>

      <div className="servicio__abre">
        <h2>{servicio.title}</h2>
        <blockquote className="cita">
          <p>{servicio.quote}</p>
        </blockquote>
      </div>

      <div className="servicio__cuerpo">
        <p>{servicio.description}</p>
        <Link href={`/cotizar?servicio=${servicio.slug}`} className="boton boton--linea">
          Agendar conversación<span className="solo-lector"> sobre {servicio.shortTitle.toLowerCase()}</span>
        </Link>
      </div>

      <div className="servicio__practica">
        <h3>Así se ve en la práctica</h3>
        <ul>
          {servicio.practice.map((texto) => {
            const { area, resto } = partir(texto);
            return (
              <li key={texto}>
                {area && <strong>{area} </strong>}
                <span>{resto}</span>
              </li>
            );
          })}
        </ul>
        <details className="abrible">
          <summary>Detalle técnico</summary>
          <p>{servicio.technical}</p>
        </details>
      </div>
    </article>
  );
}
