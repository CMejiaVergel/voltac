import type * as React from "react";
import { FOTOS } from "@/content/imagenes";
import { Retrato } from "../Retrato";
import { Escena } from "./Escena";
import "./quien.css";

/**
 * 4:50 p. m. Quiénes hacen todo esto y desde dónde.
 *
 * El retrato es provisional: en ese sitio va la foto del equipo completo
 * (medidas en `Guides/Imagenes_del_sitio.md`).
 */
export function Quien() {
  return (
    <Escena id="quien" className="quien" tintas="oscura">
      <Retrato foto={FOTOS.reloj} sizes="(max-aspect-ratio: 11/10) 100vw, 48vw" className="quien__ciudad" />
      <figure className="quien__retrato" data-en="0" style={{ "--i": 2 } as React.CSSProperties}>
        <picture>
          <source type="image/avif" srcSet="/sitio/equipo/carlos-480.avif" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/sitio/equipo/carlos-480.webp"
            width={480}
            height={480}
            alt="Carlos Mejía con gafas oscuras y camisa azul, frente a una planta"
            loading="lazy"
            decoding="async"
          />
        </picture>
        <figcaption>
          <strong>Carlos Mejía</strong> Voltac Systems, Cartagena
        </figcaption>
      </figure>
      <div className="quien__texto">
        <h2 data-en="0">Un equipo que conoce el campo, la industria y la tecnología.</h2>
        <div data-en="0" style={{ "--i": 1 } as React.CSSProperties}>
          <p>
            Somos profesionales forjados en distintas áreas de la industria y la tecnología. Por eso empezamos por
            entender cómo trabaja su gente.
          </p>
          <p>
            Trabajamos desde Cartagena. La costa puede competir con Bogotá, Medellín, Cali y cualquier ciudad del mundo,
            y queremos demostrarlo empresa por empresa.
          </p>
          <p>Este año el control de herramientas ganó un reto empresarial.</p>
        </div>
      </div>
    </Escena>
  );
}
