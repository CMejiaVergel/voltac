import type { ReactNode, Ref } from "react";
import { pantallas } from "@/content/recorrido";
import "./escena.css";

/**
 * Una escena del inicio: tantas pantallas de alto como paradas tenga, con la
 * etapa quieta mientras se pasa de una a otra.
 *
 * Lo que solo se ve en ciertas paradas lleva `data-en="0 1"`. Si en pantallas
 * angostas son otras, `data-cel`. `data-desde` dice en qué punto del paso entra,
 * de 0 a 1. `data-mueve` marca lo que mueve la escena, para devolverlo a su lugar
 * cuando la página se lee de corrido: ahí se ve todo, una cosa tras otra.
 */
export function Escena({
  id,
  className,
  tintas,
  ref,
  children,
}: {
  id: string;
  className: string;
  /** Tinta de la cabecera en cada parada: `clara` sobre fondos oscuros, `oscura` sobre claros. */
  tintas: string;
  ref?: Ref<HTMLElement>;
  children: ReactNode;
}) {
  return (
    <section
      ref={ref}
      id={id}
      className={`escena ${className}`}
      data-tintas={tintas}
      data-luego={id === "portada" ? undefined : ""}
      style={pantallas(id) as Record<string, number>}
    >
      <div className="etapa">
        <div className="etapa__cuerpo">{children}</div>
      </div>
    </section>
  );
}
