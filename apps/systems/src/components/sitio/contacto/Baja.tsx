"use client";

import * as React from "react";

export function Baja({ correo, direccion, ya }: { correo: string; direccion: string; ya: boolean }) {
  const [estado, setEstado] = React.useState<"" | "enviando" | "lista" | "fallo">(ya ? "lista" : "");
  if (estado === "lista") return <p role="status">Listo. No le volvemos a escribir novedades a {correo}. Si pide un documento en la página, ese sí le llega.</p>;
  const quitar = async () => {
    setEstado("enviando");
    const r = await fetch(direccion, { method: "POST" }).catch(() => null);
    setEstado(r?.ok ? "lista" : "fallo");
  };
  return (
    <>
      <p>Quitamos {correo} de la lista de novedades.</p>
      <p>
        <button type="button" className="boton" disabled={estado === "enviando"} onClick={() => void quitar()}>
          {estado === "enviando" ? "Un momento…" : "Dejar de recibirlos"}
        </button>
      </p>
      {estado === "fallo" && <p role="alert">No se pudo. Revise su conexión e intente de nuevo.</p>}
    </>
  );
}
