import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import type { Articulo } from "@/lib/articulo/leer";
import { comienzo } from "@/lib/articulo/cuerpo";
import { plano } from "@/lib/articulo/texto";
import "./tarjeta.css";

interface Props {
  a: Articulo;
  sizes?: string;
  prioridad?: boolean;
  /** Cuánto ocupa en la lista, de 12. */
  ancho?: number;
  /** La primera de la lista, con la foto al lado. */
  titular?: boolean;
}

/** Un artículo en una lista: su portada, su título y de qué va. */
export function Tarjeta({ a, sizes = "(max-width: 700px) 100vw, 33vw", prioridad = false, ancho, titular = false }: Props) {
  return (
    <li className={titular ? "tarjeta tarjeta--titular" : "tarjeta"} data-ancho={ancho} style={{ "--tono": a.tono.fondo, "--tono-tinta": a.tono.tinta, "--ancho": ancho } as CSSProperties}>
      <Link href={`/noticias/${a.slug}`}>
        <span className="tarjeta__foto">{a.portada && <Image src={a.portada} alt="" fill sizes={sizes} preload={prioridad} />}</span>
        <span className="tarjeta__texto">
          <h3>{a.titulo}</h3>
          <span className="tarjeta__corta">{plano(a.resumen) || comienzo(a.cuerpo)}</span>
          <span className="tarjeta__datos">{a.minutos === 1 ? "1 minuto" : `${a.minutos} minutos`}</span>
        </span>
      </Link>
    </li>
  );
}
