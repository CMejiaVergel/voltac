import Link from "next/link";
import { PACKAGES } from "@/content/services";
import { PORTAFOLIO } from "@/content/portafolio";

/** «2 a 4 semanas» → [2, 4]. La barra sale del mismo texto que lee el visitante. */
function semanas(duracion: string): [number, number] {
  const n = duracion.match(/\d+/g)?.map(Number) ?? [];
  return [n[0] ?? 0, n[1] ?? n[0] ?? 0];
}

const TOPE = Math.max(...PACKAGES.map((p) => semanas(p.duration)[1]));

/** Los paquetes como cronograma: lo primero que se compara es cuánto tarda cada uno. */
export function Paquetes() {
  return (
    <section className="paquetes" data-luego="">
      <div className="paquetes__intro">
        <h2>Paquetes de arranque.</h2>
        <p>Para quienes prefieren un punto de partida definido, con alcance y tiempo acotados.</p>
      </div>
      <div className="cronograma" style={{ "--tope": TOPE } as React.CSSProperties}>
        <div className="cronograma__eje" aria-hidden="true">
          <span>Semanas</span>
          <ol>
            {Array.from({ length: TOPE / 2 }, (_, i) => (
              <li key={i}>{(i + 1) * 2}</li>
            ))}
          </ol>
        </div>
        <ul>
          {PACKAGES.map((p) => {
            const [desde, hasta] = semanas(p.duration);
            const clave = PORTAFOLIO.find((x) => x.servicio.slug === p.relatedSlug)?.clave;
            return (
              <li key={p.name} className={`paquete paquete--${clave}`} style={{ "--desde": desde, "--hasta": hasta } as React.CSSProperties}>
                <div className="paquete__nombre">
                  <h3>{p.name}</h3>
                  <p>{p.duration}</p>
                </div>
                <div className="paquete__barra" aria-hidden="true">
                  <span />
                </div>
                <div className="paquete__texto">
                  <p>{p.description}</p>
                  <Link href={`/cotizar?servicio=${p.relatedSlug}`} className="enlace">
                    Quiero empezar por aquí<span className="solo-lector">: {p.name}</span>
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
