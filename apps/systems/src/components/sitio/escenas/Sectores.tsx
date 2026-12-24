import Link from "next/link";
import { SECTORS } from "@/content/services";
import { Cartel } from "./Cartel";
import "./sectores.css";

export function Sectores() {
  return (
    <section className="sectores" id="sectores" data-luego="">
      <div className="sectores__intro">
        <h2>Sectores donde ya resolvemos.</h2>
        <p>La tecnología es la misma; lo que cambia es el problema de cada oficio.</p>
      </div>
      <Cartel lineas={SECTORS.map((s) => ({ nombre: s.name, texto: s.description }))} />
      <Link href="/proyectos" className="boton boton--linea">
        Ver trabajos que ya entregamos
      </Link>
    </section>
  );
}
