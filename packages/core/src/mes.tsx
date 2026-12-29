"use client";

import * as React from "react";
import { hoy, sumarDias, verDia } from "./fechas";
import { cn } from "./utils";

/** El mes en cuadrícula, de lunes a domingo: el del calendario contable y el de contenido. */

export const DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

export const lunesDe = (dia: string) => sumarDias(dia, -((new Date(`${dia}T12:00:00Z`).getUTCDay() + 6) % 7));

/** El primer día del mes que queda a tantos meses de distancia. */
export function mesDe(dia: string, sumar = 0): string {
  const [ano, mes] = dia.split("-").map(Number);
  return new Date(Date.UTC(ano, mes - 1 + sumar, 1)).toISOString().slice(0, 10);
}

/** Las semanas completas que hacen falta para ver el mes entero: cinco o seis. */
export function diasDelMes(ancla: string): string[] {
  const primero = lunesDe(mesDe(ancla));
  const faltan = sumarDias(primero, 35) < mesDe(ancla, 1);
  return Array.from({ length: faltan ? 42 : 35 }, (_, i) => sumarDias(primero, i));
}

export function Mes({
  ancla,
  elegido,
  alElegir,
  hay,
  nombre: [una, varias],
}: {
  /** Cualquier día del mes que se quiere ver. */
  ancla: string;
  elegido: string | null;
  alElegir: (dia: string) => void;
  /** Lo que hay en un día, ya en orden. */
  hay: (dia: string) => { id: React.Key; texto: string; clase: string }[];
  /** «evento» y «eventos»: para quien lo oye en vez de verlo. */
  nombre: [string, string];
}) {
  const hoyMismo = hoy();
  return (
    <div className="pnl-mes">
      <div className="grid grid-cols-7 border-b border-border">
        {DIAS.map((d) => <div key={d} className="py-2 text-center text-xs font-medium text-muted-foreground">{d}</div>)}
      </div>
      <div className="grid grid-cols-7">
        {diasDelMes(ancla).map((dia) => {
          const cosas = hay(dia);
          const delMes = dia.slice(0, 7) === ancla.slice(0, 7);
          return (
            <button
              key={dia}
              type="button"
              aria-pressed={dia === elegido}
              aria-label={`${verDia(dia, { day: "numeric", month: "long" })}: ${cosas.length} ${cosas.length === 1 ? una : varias}`}
              data-hoy={dia === hoyMismo || undefined}
              onClick={() => alElegir(dia)}
              className={cn("min-h-[5.5rem] min-w-0 border-b border-r border-border p-1.5 text-left align-top transition-colors hover:bg-secondary/5", !delMes && "bg-muted/40")}
            >
              <span className={cn("mb-1 inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold", dia === hoyMismo ? "bg-primary text-white" : delMes ? "text-foreground" : "text-muted-foreground")}>
                {Number(dia.slice(8))}
              </span>
              <div className="space-y-1">
                {cosas.slice(0, 3).map((c) => (
                  <div key={c.id} className={cn("truncate text-xs font-medium", c.clase)}><span>{c.texto}</span></div>
                ))}
                {cosas.length > 3 && <p className="text-xs text-muted-foreground">y {cosas.length - 3} más</p>}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
