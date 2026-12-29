import { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { LEGAL_UPDATED } from "@/content/services";
import "./lectura.css";

interface Seccion {
  title: string;
  children: ReactNode;
}

function ancla(titulo: string): string {
  return titulo
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Documento legal con su índice al lado. El índice sale de los títulos de las secciones. */
export function LegalPage({ title, intro, fecha = LEGAL_UPDATED, children }: { title: string; intro: string; fecha?: string; children: ReactNode }) {
  const titulos = Children.toArray(children)
    .filter((c): c is ReactElement<Seccion> => isValidElement<Seccion>(c) && typeof c.props.title === "string")
    .map((c) => c.props.title);

  return (
    <div className="legal" data-abre="claro">
      <header>
        <h1>{title}</h1>
        <p>{intro}</p>
        <p className="legal__fecha">Última actualización: {fecha}</p>
      </header>
      <nav aria-label="Secciones del documento">
        <ul>
          {titulos.map((t) => (
            <li key={t}>
              <a href={`#${ancla(t)}`}>{t}</a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="texto">{children}</div>
    </div>
  );
}

export function LegalSection({ title, children }: Seccion) {
  return (
    <section id={ancla(title)}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}
