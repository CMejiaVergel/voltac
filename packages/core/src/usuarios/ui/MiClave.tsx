"use client";

import * as React from "react";
import { avisar } from "../../dialogos";
import { CAMPO, Campo, PieFormulario, Ventana } from "../../piezas";
import { cambiarMiClave } from "../acciones";
import { DosPasos } from "./DosPasos";

/** Cambiar la contraseña propia. */
export function MiClave({ alCerrar }: { alCerrar: () => void }) {
  const [f, setF] = React.useState({ actual: "", nueva: "", otra: "" });
  const [error, setError] = React.useState("");
  const [doble, setDoble] = React.useState(false);
  const [guardando, setGuardando] = React.useState(false);
  const pon = (campo: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setF({ ...f, [campo]: e.target.value });
    setError("");
  };

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (f.nueva !== f.otra) return setError("Las dos contraseñas nuevas no son iguales.");
    setGuardando(true);
    const r = await cambiarMiClave(f.actual, f.nueva).catch(() => ({ error: "No hay conexión. Revisa el internet e intenta de nuevo." }));
    setGuardando(false);
    if (r.error) return setError(r.error);
    avisar("Contraseña cambiada. En tus otros aparatos hay que volver a entrar.");
    alCerrar();
  };

  if (doble) return <DosPasos alCerrar={alCerrar} />;
  return (
    <Ventana titulo="Contraseña y seguridad" ancho="max-w-md" alCerrar={alCerrar}>
      <form onSubmit={guardar}>
        <div className="pnl-hoja-cuerpo space-y-4 p-6">
          <p>Agrega un segundo candado: un código en tu celular. <button type="button" className="min-h-11 font-semibold underline underline-offset-4" onClick={() => setDoble(true)}>Verificación en dos pasos</button></p>
          <Campo rotulo="La que usas hoy"><input type="password" required autoComplete="current-password" value={f.actual} onChange={pon("actual")} className={CAMPO} /></Campo>
          <Campo rotulo="La nueva, de 10 caracteres o más"><input type="password" required minLength={10} autoComplete="new-password" value={f.nueva} onChange={pon("nueva")} className={CAMPO} /></Campo>
          <Campo rotulo="La nueva, otra vez"><input type="password" required autoComplete="new-password" value={f.otra} onChange={pon("otra")} className={CAMPO} /></Campo>
        </div>
        <PieFormulario guardando={guardando} texto="Cambiar contraseña" error={error} />
      </form>
    </Ventana>
  );
}
