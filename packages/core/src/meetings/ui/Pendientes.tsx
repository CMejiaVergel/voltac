"use client";

import * as React from "react";
import type { Compromiso } from "../tipos";
import { cn } from "../../utils";
import { Aviso, pedir } from "./comun";

/** Lista de pendientes. Poner fecha a uno lo lleva al calendario de actividades. */
export function Pendientes({ items, onCambio }: { items: Compromiso[]; onCambio: () => void }) {
  const [error, setError] = React.useState("");
  const guardar = async (id: number, d: Record<string, unknown>) => {
    const r = await pedir(`/api/meetings/compromisos/${id}`, "PATCH", d);
    setError(r.success ? "" : r.error);
    onCambio();
  };

  return (
    <div>
      {error && <Aviso>{error}</Aviso>}
      <ul className="divide-y divide-border">
        {items.map((c) => (
          <li key={c.id} className="flex items-start gap-3 py-3">
            <input
              type="checkbox"
              checked={c.hecho}
              onChange={(e) => guardar(c.id, { hecho: e.target.checked })}
              aria-label={`Marcar hecho: ${c.descripcion}`}
              className="mt-1 h-4 w-4 accent-primary"
            />
            <div className="min-w-0 flex-1">
              <p className={cn("text-sm font-medium", c.hecho && "line-through text-muted-foreground")}>{c.descripcion}</p>
              <p className="text-xs text-muted-foreground">
                {c.responsable ?? "Sin responsable"}
                {c.reunion_titulo && ` · ${c.reunion_titulo}`}
              </p>
              <input
                type="date"
                value={c.fecha ?? ""}
                onChange={(e) => guardar(c.id, { fecha: e.target.value || null })}
                aria-label={`Fecha de: ${c.descripcion}`}
                className="mt-1 rounded-lg border border-border bg-white px-2 py-1 text-xs"
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
