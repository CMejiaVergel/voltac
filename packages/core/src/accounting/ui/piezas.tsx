"use client";

import * as React from "react";
import { FileDown, Loader2, Share2 } from "lucide-react";
import { avisar, mensajeDe } from "../../dialogos";
import { BotonIcono, ICONO } from "../../piezas";
import { cn } from "../../utils";
import { COLOR_ESTADO, verEstado } from "../comun";

/** Lo que solo tienen las pantallas de contabilidad. */

export function Estado({ estado, recibida }: { estado: string; recibida?: boolean }) {
  return <span className={cn("whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium", COLOR_ESTADO[estado])}>{verEstado(estado, recibida)}</span>;
}

let puedeCompartir: boolean | null = null;

/**
 * El PDF de un documento: abrirlo y, desde el celular, mandarlo derecho por WhatsApp o correo
 * sin tener que descargarlo y buscarlo después.
 */
export function BotonesPDF({
  url,
  nombre,
  tamano = 15,
  alCompartir,
}: {
  url: string;
  nombre: string;
  tamano?: number;
  /** Ya se le mandó a alguien: quien lo usa decide si eso cambia algo. */
  alCompartir?: () => void;
}) {
  const [comparte, setComparte] = React.useState(puedeCompartir ?? false);
  const [ocupado, setOcupado] = React.useState(false);

  React.useEffect(() => {
    puedeCompartir ??=
      window.matchMedia("(pointer: coarse)").matches &&
      !!navigator.canShare?.({ files: [new File([""], "a.pdf", { type: "application/pdf" })] });
    setComparte(puedeCompartir);
  }, []);

  const compartir = async () => {
    setOcupado(true);
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error("No se pudo armar el PDF. Intenta de nuevo.");
      await navigator.share({ files: [new File([await res.blob()], `${nombre}.pdf`, { type: "application/pdf" })], title: nombre });
      alCompartir?.();
    } catch (e) {
      // Cerrar la hoja de compartir también llega como error, y no lo es.
      if ((e as Error).name !== "AbortError") avisar(mensajeDe(e), "mal");
    } finally {
      setOcupado(false);
    }
  };

  return (
    <>
      <a href={url} target="_blank" rel="noreferrer" title="Abrir PDF" aria-label={`Abrir el PDF de ${nombre}`} className={cn(ICONO, "text-blue-600 hover:bg-blue-100")}>
        <FileDown size={tamano} />
      </a>
      {comparte && (
        <BotonIcono titulo={`Compartir el PDF de ${nombre}`} color="text-blue-600 hover:bg-blue-100" disabled={ocupado} onClick={() => void compartir()}>
          {ocupado ? <Loader2 size={tamano} className="animate-spin" /> : <Share2 size={tamano} />}
        </BotonIcono>
      )}
    </>
  );
}
