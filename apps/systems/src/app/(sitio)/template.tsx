import type { ReactNode } from "react";

/* Entrada corta al cambiar de página. Es solo CSS: el contenido ya viene
   visible en el HTML y no espera a que cargue nada. */
export default function Template({ children }: { children: ReactNode }) {
  return <div className="pagina">{children}</div>;
}
