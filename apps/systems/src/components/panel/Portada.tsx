"use client";

import * as React from "react";
import { ImagePlus } from "lucide-react";
import { aligerar } from "@voltac/core/foto";

/** La foto de portada de un proyecto o una noticia: se ve como va a quedar antes de guardar. */
export function Portada({ actual, alElegir, alQuitar, rotulo = "Foto de portada" }: { actual: string | null; alElegir: (foto: File) => void; alQuitar: () => void; rotulo?: string }) {
  const [vista, setVista] = React.useState<string | null>(null);
  React.useEffect(() => () => void (vista && URL.revokeObjectURL(vista)), [vista]);
  const foto = vista ?? actual;

  const elegir = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0];
    e.target.value = "";
    if (!archivo) return;
    const lista = await aligerar(archivo);
    setVista(URL.createObjectURL(lista));
    alElegir(lista);
  };

  return (
    <div>
      <span className="mb-1 block text-sm font-medium">{rotulo}</span>
      <label className="pnl-portada relative flex aspect-video cursor-pointer items-end justify-center overflow-hidden rounded-xl border-2 border-dashed border-border bg-secondary/5 focus-within:border-primary hover:border-primary">
        {/* `img` y no `Image`: la elegida todavía está en el navegador. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {foto && <img src={foto} alt="" className="absolute inset-0 h-full w-full object-cover" />}
        <span className={foto ? "relative mb-3 flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-foreground" : "m-auto flex items-center gap-2 text-sm font-semibold text-foreground"}>
          <ImagePlus size={18} /> {foto ? "Cambiar foto" : "Elegir foto"}
        </span>
        <input type="file" accept="image/*" aria-label={`${foto ? "Cambiar" : "Elegir"}: ${rotulo.toLowerCase()}`} onChange={(e) => void elegir(e)} className="absolute inset-0 cursor-pointer opacity-0" />
      </label>
      {foto && (
        <button
          type="button"
          onClick={() => {
            setVista(null);
            alQuitar();
          }}
          className="mt-1 min-h-10 text-sm font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          Quitar foto
        </button>
      )}
    </div>
  );
}
