import Link from "next/link";
import { SERVICES } from "@/content/services";
import { Rotulo } from "../Rotulo";
import "./presencia.css";

const SERVICIO = SERVICES.find((s) => s.slug === "presencia-digital-y-clientes")!;
const [PRIMERA, ...RESTO] = SERVICIO.quote.split(/(?<=\.) /);

/** Una frase sobre no ser visto, que al principio casi no se ve. Es solo CSS. */
export function Presencia() {
  return (
    <section className="presencia" id="presencia" data-momento="presencia" data-luego="">
      <Rotulo id="presencia">{SERVICIO.title}</Rotulo>
      <blockquote>
        <p className="presencia__frase">{PRIMERA}</p>
        <p className="presencia__resto">{RESTO.join(" ")}</p>
      </blockquote>
      <Link href={`/servicios#${SERVICIO.slug}`} className="enlace">
        Ver en detalle
      </Link>
    </section>
  );
}
