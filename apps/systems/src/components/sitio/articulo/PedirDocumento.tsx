"use client";

import * as React from "react";
import Link from "next/link";
import { PERMISO, RECURSOS, type ClaveRecurso } from "@/lib/correos/recursos";
import { esCorreo, limpiarCorreo } from "@/lib/correos/tipos";

type Respuesta = { estado?: "enviado" | "directo" | "repetido"; enlace?: string; error?: string };

/** El documento llega al correo: aquí se deja la dirección y el permiso para guardarla. */
export function PedirDocumento({ recurso }: { recurso: ClaveRecurso }) {
  const r = RECURSOS[recurso];
  const id = React.useId();
  const [error, setError] = React.useState<{ donde: "correo" | "acepta" | ""; dice: string } | null>(null);
  const [enviando, setEnviando] = React.useState(false);
  const [listo, setListo] = React.useState<(Respuesta & { correo: string }) | null>(null);
  const aviso = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (listo) aviso.current?.focus({ preventScroll: true });
  }, [listo]);

  const pedir = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = e.currentTarget;
    const d = new FormData(f);
    const correo = limpiarCorreo(d.get("correo"));
    const mal = !esCorreo(correo) ? { donde: "correo" as const, dice: correo ? "Revise el correo. Debe verse así: nombre@empresa.com" : "Escriba su correo." } : !d.get("acepta") ? { donde: "acepta" as const, dice: "Marque la casilla para poder enviárselo." } : null;
    setError(mal);
    if (mal) return (f.elements.namedItem(mal.donde) as HTMLElement).focus();
    setEnviando(true);
    try {
      const res = await fetch("/api/correos/pedir", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ recurso, correo, acepta: true, apellido: d.get("apellido") }) });
      const j = (await res.json().catch(() => ({}))) as Respuesta;
      if (res.ok && j.estado) setListo({ ...j, correo });
      else setError({ donde: "", dice: j.error ?? "No se pudo enviar. Intente de nuevo en un momento." });
    } catch {
      setError({ donde: "", dice: "No hay conexión. Revise el internet e intente de nuevo." });
    }
    setEnviando(false);
  };

  if (listo) {
    return (
      <div ref={aviso} tabIndex={-1} role="status" className="pedir" id="pedir-pdf">
        {listo.estado === "directo" ? (
          <>
            <b>Aquí la tiene</b>
            <p>Son {r.paginas} páginas en PDF, {r.peso}.</p>
            <a className="pedir__boton" href={listo.enlace}>Descargar el PDF</a>
          </>
        ) : (
          <>
            <b>{listo.estado === "repetido" ? "Ya se la enviamos hoy" : "Va en camino a su correo"}</b>
            <p>
              La enviamos a <strong>{listo.correo}</strong>. Suele llegar en un par de minutos. Si no la ve, búsquela en correo no deseado.
            </p>
            <button type="button" className="pedir__otro" onClick={() => setListo(null)}>Escribí mal el correo</button>
          </>
        )}
      </div>
    );
  }

  return (
    <form className="pedir" id="pedir-pdf" noValidate onSubmit={(e) => void pedir(e)}>
      <b>Recíbala en PDF</b>
      <p>
        {r.paginas} páginas tamaño carta, {r.peso}. Se la enviamos por correo.
      </p>
      <label htmlFor={`${id}-correo`}>Su correo</label>
      <input id={`${id}-correo`} name="correo" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} maxLength={160} placeholder="nombre@empresa.com" aria-invalid={error?.donde === "correo" || undefined} aria-describedby={error ? `${id}-error` : undefined} />
      <span className="pedir__trampa" aria-hidden="true">
        <input name="apellido" tabIndex={-1} autoComplete="off" />
      </span>
      <label className="pedir__acepta">
        <input name="acepta" type="checkbox" aria-invalid={error?.donde === "acepta" || undefined} />
        <span>
          {PERMISO} <Link href="/politica-de-privacidad">Política de datos</Link>
        </span>
      </label>
      {error && (
        <p id={`${id}-error`} role="alert" className="pedir__error">
          {error.dice}
        </p>
      )}
      <button type="submit" className="pedir__boton" disabled={enviando}>
        {enviando ? "Enviando…" : "Enviarme el PDF"}
      </button>
    </form>
  );
}
