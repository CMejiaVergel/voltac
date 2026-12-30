"use client";

import * as React from "react";
import { pedir } from "../../pedir";
import { CAMPO, Campo } from "../../piezas";

export interface Cuenta {
  id: number;
  code: string;
  name: string;
  type: string;
  is_active: number;
}

export function useCuentas() {
  const [cuentas, setCuentas] = React.useState<Cuenta[]>([]);
  React.useEffect(() => {
    // Sin la lista se puede guardar igual; queda «Sin categoría».
    pedir<Cuenta[]>("/api/accounting/accounts?todas").then(setCuentas, () => {});
  }, []);
  return cuentas;
}

/** Las que se mueven solas con facturas, traslados o cierres: elegirlas a mano contaría doble. */
const SOLAS = /^(11|1305|2205|1592|1698|33|36|37|4175)/;

/**
 * En qué se fue o de dónde entró la plata. Pagar el arriendo no puede quedar en una cuenta de
 * ingresos; y un préstamo, un aporte o un impuesto mueven plata pero no son venta ni gasto.
 */
export function OpcionesCategoria({ cuentas, tipo, valor }: { cuentas: Cuenta[]; tipo: "Ingreso" | "Egreso"; valor: string }) {
  const clases = tipo === "Ingreso" ? ["Ingreso"] : ["Egreso", "Costo"];
  const visibles = cuentas.filter((c) => String(c.id) === valor || (c.is_active && c.code.length > 1 && !SOLAS.test(c.code)));
  const suyas = visibles.filter((c) => clases.includes(c.type));
  const otras = visibles.filter((c) => ["Activo", "Pasivo", "Patrimonio"].includes(c.type));
  const opcion = (c: Cuenta) => <option key={c.id} value={String(c.id)}>{c.name}</option>;
  return (
    <>
      <option value="">Sin categoría</option>
      {otras.length ? (
        <>
          <optgroup label={tipo === "Ingreso" ? "Ingresos" : "Gastos y costos"}>{suyas.map(opcion)}</optgroup>
          <optgroup label={tipo === "Ingreso" ? "No es venta: préstamos, aportes, devoluciones" : "No es gasto: equipos, impuestos, préstamos"}>{otras.map(opcion)}</optgroup>
        </>
      ) : suyas.map(opcion)}
    </>
  );
}

export function Categoria({ tipo, valor, alElegir }: { tipo: "Ingreso" | "Egreso"; valor: string; alElegir: (id: string) => void }) {
  const cuentas = useCuentas();
  return (
    <Campo rotulo="Categoría">
      <select value={cuentas.some((c) => String(c.id) === valor) ? valor : ""} onChange={(e) => alElegir(e.target.value)} className={CAMPO}>
        <OpcionesCategoria cuentas={cuentas} tipo={tipo} valor={valor} />
      </select>
    </Campo>
  );
}
