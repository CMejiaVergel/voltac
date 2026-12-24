import Link from "next/link";
import { FOTOS, type Foto } from "@/content/imagenes";
import type { Entrada } from "@/content/portafolio";
import { TOOLS_PRODUCT } from "@/content/services";
import { Retrato } from "../Retrato";

const MITAD = "(max-width: 1000px) 100vw, 46vw";

/** Qué foto acompaña a cada solución. El encuadre de cada una está en `servicios.css`. */
const FOTO: Record<string, { foto: Foto; sizes: string }> = {
  herramientas: { foto: FOTOS.equipo, sizes: MITAD },
  informes: { foto: FOTOS.archivo, sizes: "100vw" },
  planta: { foto: FOTOS.tubo, sizes: "(max-width: 1000px) 170vw, 110vw" },
  obras: { foto: FOTOS.inspeccion, sizes: MITAD },
  medida: { foto: FOTOS.muro, sizes: "100vw" },
};

export function Servicio({ clave, servicio: s }: Entrada) {
  const { foto, sizes } = FOTO[clave];
  return (
    <article id={s.slug} className={`servicio servicio--${clave}`} data-luego="">
      {s.formerly?.map((ancla) => (
        <span key={ancla} id={ancla} className="servicio__ancla" />
      ))}
      <div className="servicio__foto">
        <Retrato foto={foto} sizes={sizes} />
      </div>

      <div className="servicio__abre">
        <h2>{s.question}</h2>
        <p className="servicio__respuesta">{s.answer}</p>
      </div>

      <div className="servicio__cuerpo">
        <p>{s.description}</p>
        {s.proof && <p>{s.proof}</p>}
      </div>

      <div className="servicio__trato">
        <h3>
          {s.title} {clave === "herramientas" && <span>{TOOLS_PRODUCT}</span>}
        </h3>
        <p className="servicio__precio">{s.price}</p>
        <p>{s.priceDetail}</p>
        <Link href={`/cotizar?servicio=${s.slug}`} className="boton">
          {s.action}
          <span className="solo-lector">: {s.title}</span>
        </Link>
      </div>

      <div className="servicio__incluye">
        <h3>{s.includesTitle ?? "Qué incluye"}</h3>
        <ul>
          {s.includes.map((texto) => (
            <li key={texto}>{texto}</li>
          ))}
        </ul>
        <p className="servicio__para">
          <strong>Para quién.</strong> {s.audience}.
        </p>
        {s.invitation && (
          <p className="servicio__invita">
            {s.invitation}{" "}
            <Link href={`/cotizar?servicio=${s.slug}`} className="enlace">
              Proponer la sesión
            </Link>
          </p>
        )}
      </div>
    </article>
  );
}
