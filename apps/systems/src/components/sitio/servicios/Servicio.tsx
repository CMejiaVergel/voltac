import Link from "next/link";
import { FOTOS, type Foto } from "@/content/imagenes";
import { serviceName, type Service } from "@/content/services";
import { Retrato } from "../Retrato";
import { MarcaQuantycs } from "../vistazos/MarcaQuantycs";

const MITAD = "(max-width: 1000px) 100vw, 46vw";

/** Qué foto acompaña a cada solución. El encuadre de cada una está en `servicios.css`. */
const FOTO: Record<string, { foto: Foto; sizes: string }> = {
  herramientas: { foto: FOTOS.equipo, sizes: MITAD },
  mantenimiento: { foto: FOTOS.taller, sizes: "(max-width: 1000px) 150vw, 90vw" },
  planta: { foto: FOTOS.tubo, sizes: "(max-width: 1000px) 170vw, 110vw" },
  obras: { foto: FOTOS.inspeccion, sizes: MITAD },
  medida: { foto: FOTOS.muro, sizes: "100vw" },
  informes: { foto: FOTOS.archivo, sizes: "100vw" },
};

export function Servicio({ clave, servicio: s }: { clave: string; servicio: Service }) {
  const { foto, sizes } = FOTO[clave];
  // El taller no tiene tres pasos de uso: se cuenta cómo es la sesión.
  const pasos = s.how ?? s.steps?.map((p) => ({ verb: p.time, text: p.description })) ?? [];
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
        <h3 className="servicio__nombre">{s.product ? <MarcaQuantycs modulo={s.product} /> : s.title}</h3>
        <p>{s.description}</p>
        {s.proof && <p>{s.proof}</p>}
      </div>

      <div className="servicio__como">
        <h3>{s.how ? "Cómo funciona" : "Cómo es"}</h3>
        <ol>
          {pasos.map((p) => (
            <li key={p.verb}>
              <strong>{p.verb}</strong> {p.text}
            </li>
          ))}
        </ol>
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
        {s.invitation && <p className="servicio__invita">{s.invitation}</p>}
        <Link href={`/cotizar?servicio=${s.slug}`} className="enlace servicio__sigue">
          Preguntar por {s.product ? serviceName(s) : s.title.toLowerCase()}
        </Link>
      </div>
    </article>
  );
}
