import Link from "next/link";
import { FOTOS } from "@/content/imagenes";
import { Retrato } from "../Retrato";
import "./lectura.css";

export function NoEncontrada() {
  return (
    <section className="perdida">
      <Retrato foto={FOTOS.aerea} prioridad sizes="(max-aspect-ratio: 11/10) 150vh, 100vw" alt="" className="perdida__foto" />
      <div className="perdida__texto">
        <h1>Esta página no existe.</h1>
        <p>La dirección pudo cambiar o tener un error. Desde aquí puede seguir:</p>
        <div className="acciones">
          <Link href="/" className="boton">
            Ir al inicio
          </Link>
          <Link href="/servicios" className="enlace">
            Ver los servicios
          </Link>
        </div>
      </div>
    </section>
  );
}
