"use client";

import * as React from "react";
import { avisar } from "../../dialogos";
import { CAMPO, Campo, Cargando, Fallo, PieFormulario, Ventana } from "../../piezas";
import { activarMiDoble, prepararMiDoble, quitarMiDoble, verMiDoble } from "../acciones";

type Preparada = { secreto: string; enlace: string; dibujo: string };
const SIN_RED = { error: "No hay conexión. Revisa el internet e intenta de nuevo." };

/** Activar o quitar la verificación en dos pasos de la cuenta propia. */
export function DosPasos({ alCerrar }: { alCerrar: () => void }) {
  const [activa, setActiva] = React.useState<boolean | null>(null);
  const [clave, setClave] = React.useState("");
  const [codigo, setCodigo] = React.useState("");
  const [lista, setLista] = React.useState<Preparada | null>(null);
  const [respaldo, setRespaldo] = React.useState<string[] | null>(null);
  const [error, setError] = React.useState("");
  const [guardando, setGuardando] = React.useState(false);

  React.useEffect(() => {
    verMiDoble().then((r) => (r.error ? setError(r.error) : setActiva(!!r.activa)), () => setError(SIN_RED.error));
  }, []);

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    setError("");
    if (activa) {
      const r = await quitarMiDoble(clave, codigo).catch(() => SIN_RED);
      setGuardando(false);
      if (r.error) return setError(r.error);
      avisar("Verificación en dos pasos quitada. Para entrar basta la contraseña.");
      return alCerrar();
    }
    if (!lista) {
      const r: Partial<Preparada> & { error?: string } = await prepararMiDoble(clave).catch(() => SIN_RED);
      setGuardando(false);
      return r.error ? setError(r.error) : setLista(r as Preparada);
    }
    const r: { respaldo?: string[]; error?: string } = await activarMiDoble(clave, lista.secreto, codigo).catch(() => SIN_RED);
    setGuardando(false);
    if (r.error) return setError(r.error);
    setRespaldo(r.respaldo!);
  };

  const campoCodigo = (
    <Campo rotulo={activa ? "El código de tu aplicación, o uno de respaldo" : "El código de seis números que aparece"}>
      <input required autoFocus={!activa} inputMode={activa ? "text" : "numeric"} autoComplete="one-time-code" maxLength={12} value={codigo} onChange={(e) => setCodigo(e.target.value)} className={CAMPO} />
    </Campo>
  );
  const [lado, trazo] = lista?.dibujo.split("|") ?? [];

  return (
    <Ventana titulo="Verificación en dos pasos" ancho="max-w-md" alCerrar={alCerrar}>
      {respaldo ? (
        <form onSubmit={(e) => { e.preventDefault(); alCerrar(); }}>
          <div className="pnl-hoja-cuerpo space-y-4 p-6">
            <p><strong>Quedó activa.</strong> Guarda estos códigos fuera del celular. Si lo pierdes, cada uno te deja entrar una vez. No se vuelven a mostrar.</p>
            <ul className="grid grid-cols-2 gap-2 font-mono text-lg">{respaldo.map((c) => <li key={c} className="rounded bg-slate-100 px-3 py-2 text-center">{c}</li>)}</ul>
            <button type="button" className="min-h-11 font-semibold underline underline-offset-4" onClick={() => navigator.clipboard.writeText(respaldo.join("\n")).then(() => avisar("Copiados."), () => avisar("No se pudieron copiar. Escríbelos a mano.", "mal"))}>Copiar los códigos</button>
          </div>
          <PieFormulario guardando={false} texto="Ya los guardé" error="" />
        </form>
      ) : activa === null ? (
        <div className="p-6">{error ? <Fallo texto={error} /> : <Cargando />}</div>
      ) : (
        <form onSubmit={guardar}>
          <div className="pnl-hoja-cuerpo space-y-4 p-6">
            {activa && <p>Está activa. Para quitarla, escribe tu contraseña y un código.</p>}
            {!activa && !lista && <p>Además de la contraseña, el panel te pide un código que cambia cada treinta segundos en tu celular. Necesitas una aplicación como Google Authenticator.</p>}
            {!lista && <Campo rotulo="Tu contraseña"><input type="password" required autoComplete="current-password" value={clave} onChange={(e) => setClave(e.target.value)} className={CAMPO} /></Campo>}
            {lista && (
              <>
                <p>En la aplicación, toca «+» y escanea esto. Si estás en el celular, <a className="font-semibold underline underline-offset-4" href={lista.enlace}>ábrelo en la aplicación</a>.</p>
                <svg viewBox={`-3 -3 ${Number(lado) + 6} ${Number(lado) + 6}`} className="mx-auto w-56 max-w-full rounded bg-white" role="img" aria-label="Código para escanear"><path d={trazo} fill="#000" /></svg>
                <p className="text-sm">O escribe esta clave: <code className="break-all font-mono">{lista.secreto.match(/.{4}/g)!.join(" ")}</code></p>
              </>
            )}
            {(activa || lista) && campoCodigo}
          </div>
          <PieFormulario guardando={guardando} texto={activa ? "Quitar" : lista ? "Activar" : "Continuar"} error={error} />
        </form>
      )}
    </Ventana>
  );
}
