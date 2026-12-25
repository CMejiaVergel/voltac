import type { ReactNode } from "react";
import { MarcaQuantycs } from "./MarcaQuantycs";
import "./vistazos.css";

/**
 * Un vistazo a Quantycs: pocas cosas, en letra grande y con datos inventados.
 *
 * No es una captura. Una captura mostraría la planta de un cliente y tendría letra
 * que en un celular nadie alcanza a leer. La misma ventana sale en la portada, en
 * la escena de cada módulo y en el video.
 */
export function Ventana({
  modulo,
  paso,
  className = "",
  children,
}: {
  modulo: string;
  /** Lo que va mostrando, de 0 a 2. Con −1 todavía no ha entrado nada. */
  paso: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`ventana ${className}`} data-paso={paso}>
      <div className="ventana__todo">
        <div className="ventana__barra">
          <MarcaQuantycs modulo={modulo} />
          <span className="ventana__ejemplo">Datos de ejemplo</span>
        </div>
        <div className="ventana__cuerpo">{children}</div>
      </div>
    </div>
  );
}

/** Tres momentos de la misma pantalla. Solo se puede tocar el que se está viendo. */
export function Hojas({ paso, children }: { paso: number; children: ReactNode[] }) {
  return (
    <div className="hojas">
      {children.map((hoja, i) => (
        <div key={i} className="hoja" data-hoja={i === paso ? "si" : i < paso ? "fue" : "falta"} inert={i !== paso}>
          {hoja}
        </div>
      ))}
    </div>
  );
}

export interface PropsVista {
  paso: number;
  /** En la escena se puede tocar; en la portada y en el video solo se mira. */
  tactil?: boolean;
}
