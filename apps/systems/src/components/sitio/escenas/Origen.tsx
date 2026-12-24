import { FOTOS } from "@/content/imagenes";
import { PARTNERS } from "@/content/partners";
import { PILLARS } from "@/content/services";
import { Rotulo } from "../Rotulo";
import { CamaraViva } from "./CamaraViva";
import "./origen.css";

/* Este componente no lleva "use client" a propósito: la lista de marcas trae
   nombres que todavía no se muestran y así no viajan al navegador. */
export function Origen() {
  return (
    <section className="origen" id="origen" data-momento="origen" data-luego="">
      <CamaraViva foto={FOTOS.ingeniera} sizes="(max-aspect-ratio: 11/10) 202vw, 168vh" className="origen__foto" />
      <div className="origen__texto">
        <Rotulo id="origen">¿Por qué Voltac?</Rotulo>
        <p className="origen__bajada">
          Nuestro origen está en la industria, y de ahí viene nuestra forma de trabajar: primero
          entendemos cómo funciona el negocio, después elegimos la tecnología. Nunca al revés. El
          resultado es siempre el mismo: menos horas perdidas, menos errores y más capacidad de
          atender sin contratar más personal.
        </p>
        <ul className="pilares">
          {PILLARS.map((p) => (
            <li key={p.title}>
              <h3>{p.title}</h3>
              <p>{p.description}</p>
            </li>
          ))}
        </ul>
        <div className="marcas">
          <p id="marcas">Tecnología con la que trabajamos</p>
          <ul aria-labelledby="marcas">
            {PARTNERS.map((m) => {
              const Icono = m.icon;
              if (!Icono) return null;
              return (
                <li key={m.name}>
                  {m.isWordmark ? <Icono size={84} title={m.name} /> : <Icono size={22} aria-hidden="true" />}
                  {!m.isWordmark && <span>{m.name}</span>}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
