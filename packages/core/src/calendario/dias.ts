import { sumarDias } from "@voltac/core/fechas";

/* Las mismas cuentas de `@voltac/core/mes`, que es de cliente y el servidor no las puede llamar. */
export const lunesDe = (dia: string) => sumarDias(dia, -((new Date(`${dia}T12:00:00Z`).getUTCDay() + 6) % 7));

/** Las semanas completas que hacen falta para ver el mes entero: cinco o seis. */
export function diasDelMes(ancla: string): string[] {
  const [ano, mes] = ancla.split("-").map(Number);
  const uno = (m: number) => new Date(Date.UTC(ano, m, 1)).toISOString().slice(0, 10);
  const primero = lunesDe(uno(mes - 1));
  return Array.from({ length: sumarDias(primero, 35) < uno(mes) ? 42 : 35 }, (_, i) => sumarDias(primero, i));
}
