import Link from "next/link";
import { FOTOS } from "@/content/imagenes";
import { Retrato } from "../Retrato";
import { Rotulo } from "../Rotulo";
import "./cierre.css";

/** Se acaba el turno a tiempo: la luz se va apagando mientras se lee la invitación. */
export function Cierre() {
  return (
    <section className="cierre" id="cierre" data-momento="cierre" data-luego="">
      <div className="cierre__foto">
        <Retrato foto={FOTOS.salida} sizes="(max-aspect-ratio: 11/10) 190vw, max(100vw, 150vh)" />
        <div className="cierre__sombra" aria-hidden="true" />
      </div>
      <div className="cierre__texto">
        <Rotulo id="cierre">Empecemos por una conversación de 30 minutos.</Rotulo>
        <p>
          Cuéntenos qué tarea le está consumiendo más tiempo, qué cliente se le está escapando o qué
          requisito cumple con angustia cada mes. Le decimos con franqueza si tiene solución, cuál
          sería y en cuánto tiempo se vería el resultado. Sin costo y sin compromiso.
        </p>
        <Link href="/cotizar" className="boton">
          Quiero esa conversación
        </Link>
      </div>
    </section>
  );
}
