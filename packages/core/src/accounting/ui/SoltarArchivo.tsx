"use client";

import * as React from "react";
import { FileUp, Loader2 } from "lucide-react";
import { cn } from "../../utils";

/** Un recuadro donde se suelta un archivo o se toca para elegirlo. */
export function SoltarArchivo({ titulo, pista, acepta, ocupado, alElegir, className }: { titulo: string; pista: string; acepta: string; ocupado?: boolean; alElegir: (f: File) => void; className?: string }) {
  const [encima, setEncima] = React.useState(false);
  return (
    <label
      onDragOver={(e) => { e.preventDefault(); setEncima(true); }}
      onDragLeave={() => setEncima(false)}
      onDrop={(e) => {
        e.preventDefault();
        setEncima(false);
        const f = e.dataTransfer.files[0];
        if (f && !ocupado) alElegir(f);
      }}
      className={cn("flex cursor-pointer items-center gap-4 rounded-xl border-2 border-dashed px-5 py-4 transition-colors has-focus-visible:ring-2 has-focus-visible:ring-primary", encima ? "border-primary bg-primary/5" : "border-border hover:bg-secondary/5", className)}
    >
      <input type="file" accept={acepta} className="sr-only" disabled={ocupado} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) alElegir(f); }} />
      <span className="shrink-0 text-primary">{ocupado ? <Loader2 size={24} className="animate-spin" /> : <FileUp size={24} />}</span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-foreground">{ocupado ? "Leyendo…" : titulo}</span>
        <span className="block text-xs text-muted-foreground">{pista}</span>
      </span>
    </label>
  );
}
