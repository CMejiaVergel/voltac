export interface BudgetRange {
  value: string;
  label: string;
}

export const BUDGET_RANGES: BudgetRange[] = [
  { value: "1-3M", label: "$1 a $3 millones COP" },
  { value: "3-6M", label: "$3 a $6 millones COP" },
  { value: "6-10M", label: "$6 a $10 millones COP" },
  { value: "10M+", label: "Más de $10 millones COP" },
  { value: "por-definir", label: "Todavía no lo tengo definido" },
];

/**
 * Texto legible de un presupuesto guardado.
 *
 * Devuelve el valor crudo cuando no lo reconoce, que es lo que pasa con los
 * leads anteriores al cambio a pesos (`1k-5k`, `50k+`…). Traducirlos sería
 * mentir sobre lo que esa persona marcó: eligió un rango en dólares y el
 * histórico debe seguir diciendo eso.
 */
export function budgetLabel(value?: string | null): string {
  if (!value) return "";
  return BUDGET_RANGES.find((r) => r.value === value)?.label ?? value;
}
