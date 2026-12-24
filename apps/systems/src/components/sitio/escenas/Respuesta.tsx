import type { ReactNode } from "react";
import Link from "next/link";
import { solucion } from "@/content/portafolio";

/**
 * Cómo se resuelve la pregunta de una escena, cuánto vale y cómo seguir.
 *
 * «Me interesa» no saca a nadie de la página: sigue el mismo camino, ya sin las
 * otras soluciones, hasta la conversación.
 */
export function Respuesta({
  clave,
  demo,
  en = "1",
  cel = ["1 2", "2"],
  titular,
  desde,
  children,
}: {
  clave: string;
  /** Un ejemplo que se puede tocar. */
  demo?: ReactNode;
  /** Parada en la que se lee, en pantallas anchas. */
  en?: string;
  /** Paradas en pantallas angostas: el titular y el resto. */
  cel?: [string, string];
  /** En qué punto del paso aparecen el titular y el ejemplo, de 0 a 1. */
  titular?: number;
  desde?: number;
  children?: ReactNode;
}) {
  const s = solucion(clave);
  const [primera] = cel[0].split(" ");
  return (
    <div className="respuesta">
      <h3 className="respuesta__titulo" data-en={en} data-cel={cel[0]} data-desde={titular}>
        {s.answer}
      </h3>
      {demo && (
        <div className="respuesta__demo" data-en={en} data-cel={primera} data-desde={desde}>
          {demo}
        </div>
      )}
      <div className="respuesta__detalle" data-en={en} data-cel={cel[1]}>
        <p>{s.description}</p>
        {s.proof && <p>{s.proof}</p>}
        <p className="precio">
          <strong>{s.price}</strong> <span>{s.priceDetail}</span>
        </p>
        <div className="acciones">
          <a href="#empieza" data-tema={clave} className="boton">
            {s.action}
          </a>
          <Link href={`/servicios#${s.slug}`} className="enlace">
            Ver {(s.includesTitle ?? "Qué incluye").toLowerCase()}
          </Link>
        </div>
        {children}
      </div>
    </div>
  );
}
