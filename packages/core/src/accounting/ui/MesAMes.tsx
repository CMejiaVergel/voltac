"use client";

import * as React from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { verMes } from "../../fechas";
import { dinero } from "../comun";

export interface Mes {
  mes: string;
  ingresos: number;
  egresos: number;
}

/** Azul y magenta: verde y rojo, lo de siempre, no los distingue uno de cada doce hombres. */
export const COLOR_INGRESO = "#0a57f5";
export const COLOR_EGRESO = "#ee1550";

const corto = new Intl.NumberFormat("es-CO", { notation: "compact", maximumFractionDigits: 1 });

/** Lo que entró al lado de lo que salió, mes por mes. */
export function MesAMes({ meses, moneda = "COP", alto = 260 }: { meses: Mes[]; moneda?: string; alto?: number }) {
  if (meses.every((m) => !m.ingresos && !m.egresos)) {
    return <p className="grid place-items-center py-16 text-sm text-muted-foreground">No hay movimientos en estos meses.</p>;
  }
  return (
    <ResponsiveContainer width="100%" height={alto}>
      <BarChart data={meses.map((m) => ({ ...m, nombre: verMes(m.mes).split(" ")[0] }))} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} barGap={2} barCategoryGap="22%">
        <CartesianGrid vertical={false} stroke="rgba(18,19,43,0.08)" />
        <XAxis dataKey="nombre" tick={{ fontSize: 12, fill: "#565d5a" }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
        <YAxis tickFormatter={(v: number) => corto.format(v)} tick={{ fontSize: 12, fill: "#565d5a" }} axisLine={false} tickLine={false} width={56} />
        <Tooltip
          cursor={{ fill: "rgba(18,19,43,0.05)" }}
          labelFormatter={(_, filas) => verMes(filas?.[0]?.payload?.mes ?? "")}
          formatter={(v) => dinero(Number(v), moneda)}
          contentStyle={{ border: "1px solid #d5dcd8", borderRadius: 6, fontSize: 13, color: "#17181f" }}
          itemStyle={{ color: "#17181f" }}
        />
        <Legend iconType="circle" iconSize={9} wrapperStyle={{ fontSize: 13, paddingTop: 8 }} formatter={(t) => <span style={{ color: "#17181f" }}>{t}</span>} />
        <Bar dataKey="ingresos" name="Entró" fill={COLOR_INGRESO} radius={[4, 4, 0, 0]} maxBarSize={22} />
        <Bar dataKey="egresos" name="Salió" fill={COLOR_EGRESO} radius={[4, 4, 0, 0]} maxBarSize={22} />
      </BarChart>
    </ResponsiveContainer>
  );
}
