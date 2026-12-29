"use client";

import * as React from "react";
import { useAqui } from "../motor/guia";
import { hayMovimiento } from "../motor/modo";
import { Ventana } from "../vistazos/Ventana";
import { Reporte } from "../vistazos/VistaProyectos";

/** El celular de quien está en la obra. Lo que marque aquí es lo que después ve la oficina. */
export function Frente({ hechas, cambiar }: { hechas: boolean[]; cambiar: React.Dispatch<React.SetStateAction<boolean[]>> }) {
  const aqui = useAqui("obras", 1);
  const visto = React.useRef(false);
  const [foto, setFoto] = React.useState(true);

  // La primera vez, alguien termina la formaleta y sube la foto mientras se mira.
  React.useEffect(() => {
    if (!aqui || visto.current || !hayMovimiento()) return;
    cambiar([true, true, false, false]);
    setFoto(false);
    const marca = (i: boolean) => cambiar((h) => [h[0], h[1], i, h[3]]);
    const relojes = [
      window.setTimeout(() => {
        visto.current = true;
        marca(true);
      }, 1500),
      window.setTimeout(() => setFoto(true), 2100),
    ];
    return () => {
      relojes.forEach((r) => window.clearTimeout(r));
      setFoto(true);
      if (!visto.current) marca(true);
    };
  }, [aqui, cambiar]);

  return (
    <Ventana modulo="Projects" paso={1} className={`ventana--celular${foto ? "" : " sin-foto"}`}>
      <div className="hoja" data-hoja="si">
        <Reporte
          hechas={hechas}
          cambiar={(h) => {
            visto.current = true;
            cambiar(h);
          }}
        />
        <p className="ventana__ejemplo">Datos de ejemplo</p>
      </div>
    </Ventana>
  );
}
