"use client";

import * as React from "react";
import { mensajeDe } from "../../../dialogos";
import { pedir } from "../../../pedir";

/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Lo que hace falta antes de mostrar el formulario de un documento.
 *
 * El listado no trae los ítems. Abrir el formulario con lo que había en la fila —como se
 * hacía— mostraba una cotización vacía, y guardarla la dejaba así de verdad. Por eso se pide
 * completo y el formulario no existe hasta que llega.
 */
export function useDocumento(ruta: string, id: number | undefined) {
  const [carga, setCarga] = React.useState<{ doc: any; ajustes: any } | null>(null);
  const [fallo, setFallo] = React.useState("");
  const [vez, setVez] = React.useState(0);

  React.useEffect(() => {
    let vivo = true;
    setFallo("");
    Promise.all([
      id ? pedir(`${ruta}/${id}`) : null,
      // Sin las condiciones de siempre se puede trabajar; no es motivo para no abrir.
      pedir("/api/accounting/settings").catch(() => ({})),
    ]).then(
      ([doc, ajustes]) => vivo && setCarga({ doc, ajustes }),
      (e) => vivo && setFallo(mensajeDe(e)),
    );
    return () => {
      vivo = false;
    };
  }, [ruta, id, vez]);

  return { carga, fallo, reintentar: () => setVez((v) => v + 1) };
}
/* eslint-enable @typescript-eslint/no-explicit-any */
