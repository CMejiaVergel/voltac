"use client";

import * as React from "react";
import { hoy, sumarDias } from "../../fechas";
import { CAMPO } from "../../piezas";

/** Un rango de fechas; vacío quiere decir sin límite. */
export interface Rango {
  desde: string;
  hasta: string;
}

/** Del primer día de un mes al último de otro. El mes 0 es diciembre del año pasado. */
const meses = (ano: number, de: number, a: number): Rango => {
  const dia = (mes: number) => new Date(Date.UTC(ano, mes - 1, 1)).toISOString().slice(0, 10);
  return { desde: dia(de), hasta: sumarDias(dia(a + 1), -1) };
};

/**
 * Los periodos con los que se trabaja aquí. El bimestre y el cuatrimestre están porque son
 * los del IVA: de enero a febrero, de marzo a abril… o de enero a abril, de mayo a agosto…
 */
export const PERIODOS = {
  mes: "Este mes",
  mes_pasado: "Mes pasado",
  bimestre: "Este bimestre",
  trimestre: "Este trimestre",
  cuatrimestre: "Este cuatrimestre",
  ano: "Este año",
  ano_pasado: "Año pasado",
  todo: "Todo",
  otro: "Elegir fechas",
};
export type IdPeriodo = keyof typeof PERIODOS;

export function rangoDe(id: IdPeriodo): Rango {
  const [ano, mes] = hoy().split("-").map(Number);
  const tramo = (n: number) => Math.floor((mes - 1) / n) * n + 1;
  switch (id) {
    case "mes": return meses(ano, mes, mes);
    case "mes_pasado": return meses(ano, mes - 1, mes - 1);
    case "bimestre": return meses(ano, tramo(2), tramo(2) + 1);
    case "trimestre": return meses(ano, tramo(3), tramo(3) + 2);
    case "cuatrimestre": return meses(ano, tramo(4), tramo(4) + 3);
    case "ano": return { desde: `${ano}-01-01`, hasta: `${ano}-12-31` };
    case "ano_pasado": return { desde: `${ano - 1}-01-01`, hasta: `${ano - 1}-12-31` };
    default: return { desde: "", hasta: "" };
  }
}

export function Periodo({
  id,
  rango,
  alCambiar,
  sin = [],
}: {
  id: IdPeriodo;
  rango: Rango;
  alCambiar: (id: IdPeriodo, rango: Rango) => void;
  /** Los que no tienen sentido en esta pantalla. */
  sin?: IdPeriodo[];
}) {
  return (
    <>
      <select
        aria-label="Periodo"
        value={id}
        onChange={(e) => {
          const nuevo = e.target.value as IdPeriodo;
          // Al elegir fechas se parte de las que ya se estaban viendo.
          alCambiar(nuevo, nuevo === "otro" ? { desde: rango.desde || `${hoy().slice(0, 7)}-01`, hasta: rango.hasta || hoy() } : rangoDe(nuevo));
        }}
        className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
      >
        {(Object.keys(PERIODOS) as IdPeriodo[]).filter((p) => !sin.includes(p)).map((p) => (
          <option key={p} value={p}>{PERIODOS[p]}</option>
        ))}
      </select>
      {id === "otro" && (
        <div className="col-span-full flex items-center gap-2 text-sm text-muted-foreground">
          <input type="date" aria-label="Desde" value={rango.desde} max={rango.hasta} onChange={(e) => e.target.value && alCambiar(id, { ...rango, desde: e.target.value })} className={CAMPO} />
          a
          <input type="date" aria-label="Hasta" value={rango.hasta} min={rango.desde} onChange={(e) => e.target.value && alCambiar(id, { ...rango, hasta: e.target.value })} className={CAMPO} />
        </div>
      )}
    </>
  );
}
