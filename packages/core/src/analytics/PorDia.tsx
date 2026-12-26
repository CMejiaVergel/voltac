"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { verDia } from "../fechas";

const corta = (dia: string) => verDia(dia, { day: "numeric", month: "short" }).replace(/ de /, " ").replace(".", "");

/** Cuánta gente entró cada día. */
export function PorDia({ dias, color }: { dias: { dia: string; visitantes: number; vistas: number }[]; color: string }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={dias} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} barCategoryGap="18%">
        <CartesianGrid vertical={false} stroke="rgba(18,19,43,0.08)" />
        <XAxis dataKey="dia" tickFormatter={corta} tick={{ fontSize: 12, fill: "#565d5a" }} axisLine={false} tickLine={false} minTickGap={24} interval="preserveStartEnd" />
        <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#565d5a" }} axisLine={false} tickLine={false} width={34} />
        <Tooltip
          cursor={{ fill: "rgba(18,19,43,0.05)" }}
          labelFormatter={(dia) => verDia(String(dia), { weekday: "long", day: "numeric", month: "long" })}
          formatter={(n, _, fila) => [`${n} · ${fila.payload.vistas} ${fila.payload.vistas === 1 ? "página vista" : "páginas vistas"}`, "Personas"]}
          contentStyle={{ border: "1px solid #d5dcd8", borderRadius: 6, fontSize: 13, color: "#17181f" }}
          itemStyle={{ color: "#17181f" }}
        />
        <Bar dataKey="visitantes" fill={color} radius={[4, 4, 0, 0]} maxBarSize={26} />
      </BarChart>
    </ResponsiveContainer>
  );
}
