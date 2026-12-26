"use client";

import * as React from "react";
import { pedir } from "../../pedir";
import { CAMPO, Campo } from "../../piezas";

interface Cuenta {
  id: number;
  code: string;
  name: string;
  type: string;
  is_active: number;
}

/**
 * En qué se fue o de dónde entró la plata. Solo salen las cuentas que tienen que ver: pagar el
 * arriendo no puede quedar en una cuenta de ingresos. Sin categoría no hay informe que sirva.
 */
export function Categoria({ tipo, valor, alElegir }: { tipo: "Ingreso" | "Egreso"; valor: string; alElegir: (id: string) => void }) {
  const [cuentas, setCuentas] = React.useState<Cuenta[]>([]);
  React.useEffect(() => {
    // Sin la lista se puede guardar igual; queda «Sin categoría».
    pedir<Cuenta[]>("/api/accounting/accounts?todas").then(setCuentas, () => {});
  }, []);

  const clases = tipo === "Ingreso" ? ["Ingreso"] : ["Egreso", "Costo"];
  const visibles = cuentas.filter(
    (c) => String(c.id) === valor || (c.is_active && clases.includes(c.type) && c.code.length > 1),
  );
  return (
    <Campo rotulo="Categoría">
      <select value={visibles.some((c) => String(c.id) === valor) ? valor : ""} onChange={(e) => alElegir(e.target.value)} className={CAMPO}>
        <option value="">Sin categoría</option>
        {visibles.map((c) => (
          <option key={c.id} value={String(c.id)}>{c.name}</option>
        ))}
      </select>
    </Campo>
  );
}
