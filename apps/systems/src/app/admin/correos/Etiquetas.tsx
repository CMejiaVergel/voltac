"use client";

import * as React from "react";
import { X } from "lucide-react";
import { CAMPO } from "@voltac/core/piezas";

export function Etiquetas({ puestas, usadas, alCambiar }: { puestas: string[]; usadas: string[]; alCambiar: (e: string[]) => void }) {
  const [nueva, setNueva] = React.useState("");
  const lista = React.useId();
  const poner = (e: string) => {
    const t = e.trim();
    if (t && !puestas.includes(t)) alCambiar([...puestas, t]);
    setNueva("");
  };
  return (
    <div>
      <label className="block">
        <span className="mb-1 block text-sm font-medium">Etiquetas</span>
        <input
          list={lista}
          value={nueva}
          onChange={(e) => (e.target.value.endsWith(",") ? poner(e.target.value.slice(0, -1)) : setNueva(e.target.value))}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            poner(nueva);
          }}
          onBlur={() => poner(nueva)}
          placeholder="Escribe una y oprime Enter"
          className={CAMPO}
        />
      </label>
      <datalist id={lista}>{usadas.filter((u) => !puestas.includes(u)).map((u) => <option key={u} value={u} />)}</datalist>
      {puestas.length > 0 && (
        <ul className="correos-etiquetas">
          {puestas.map((e) => <li key={e}>{e}<button type="button" aria-label={`Quitar ${e}`} onClick={() => alCambiar(puestas.filter((x) => x !== e))}><X size={15} /></button></li>)}
        </ul>
      )}
    </div>
  );
}
