import { puerta } from "@/content/imagenes";
import { PORTAFOLIO } from "@/content/portafolio";
import { serviceName } from "@/content/services";
import { Retrato } from "../Retrato";

/** Índice de la página: cinco franjas de foto, una por pregunta, que se abren al pasar por ellas. */
export function Puertas() {
  return (
    <nav className="puertas" aria-label="Ir a una pregunta">
      <ul>
        {PORTAFOLIO.map(({ clave, servicio }) => (
          <li key={clave} className={`puerta tono--${clave}`}>
            <a href={`#${servicio.slug}`}>
              <Retrato foto={puerta(clave)} alt="" prioridad sizes="(max-width: 1000px) 40vw, 32vw" className="puerta__foto" />
              <span className="puerta__texto">
                <strong>{servicio.shortQuestion}</strong> <span>{serviceName(servicio)}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
