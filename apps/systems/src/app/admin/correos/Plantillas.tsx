"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { avisar, confirmar } from "@voltac/core/dialogos";
import { BotonIcono } from "@voltac/core/piezas";
import type { Plantilla } from "@/lib/correos/tipos";
import { tonoDe } from "@/lib/articulo/tonos";
import { borrarPlantilla } from "./actions";

export function Plantillas({ plantillas, alAbrir, alUsar }: { plantillas: Plantilla[]; alAbrir: (p: Plantilla | null) => void; alUsar: (p: Plantilla) => void }) {
  const borrar = (p: Plantilla) =>
    confirmar({ titulo: `¿Borrar «${p.nombre}»?`, texto: "Los envíos que ya la usaron no cambian.", aceptar: "Borrar", peligro: true, hacer: async () => {
      const { error } = await borrarPlantilla(p.id);
      if (error) return error;
      avisar("Borrada.");
    } });
  return (
    <ul className="correos-plantillas">
      {plantillas.map((p) => (
        <li key={p.id}>
          <button type="button" onClick={() => alAbrir(p)} aria-label={`Editar ${p.nombre}`} className="correos-plantillas__tapa" style={{ background: tonoDe(p.tono).fondo, color: tonoDe(p.tono).tinta }}>{p.titular || "Sin título todavía"}</button>
          <div className="correos-plantillas__pie">
            <div className="min-w-0 flex-1">
              <strong>{p.nombre}</strong>
              <p>{p.recurso ? "Sale sola cuando alguien pide el documento en la página." : p.asunto || "El asunto se escribe al usarla."}</p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {!p.recurso && <button type="button" onClick={() => alUsar(p)} className="min-h-9 rounded-lg border border-border px-3 text-sm font-semibold text-primary hover:bg-secondary/5">Usar</button>}
              <BotonIcono titulo={`Editar ${p.nombre}`} onClick={() => alAbrir(p)}><Pencil size={16} /></BotonIcono>
              {!p.recurso && <BotonIcono titulo={`Borrar ${p.nombre}`} color="text-red-600 hover:bg-red-100" onClick={() => void borrar(p)}><Trash2 size={16} /></BotonIcono>}
            </div>
          </div>
        </li>
      ))}
      <li className="correos-plantillas__nueva"><button type="button" onClick={() => alAbrir(null)}><Plus size={20} /> Nueva plantilla</button></li>
    </ul>
  );
}
