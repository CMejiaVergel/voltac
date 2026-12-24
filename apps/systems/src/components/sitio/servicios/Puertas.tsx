import { puerta } from "@/content/imagenes";
import { PORTAFOLIO } from "@/content/portafolio";
import { Retrato } from "../Retrato";

/** Índice de la página: siete franjas de foto que se abren al pasar por ellas. */
export function Puertas() {
  return (
    <nav className="puertas" aria-label="Ir a un servicio">
      <ul>
        {PORTAFOLIO.map(({ clave, servicio }) => (
          <li key={clave} className={`puerta puerta--${clave}`}>
            <a href={`#${servicio.slug}`}>
              <Retrato foto={puerta(clave)} alt="" prioridad sizes="(max-width: 900px) 40vw, 27vw" className="puerta__foto" />
              <span className="puerta__nombre">{servicio.shortTitle}</span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
