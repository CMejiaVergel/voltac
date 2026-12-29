"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import { Persona } from "./Persona";

type Entrar = (previo: undefined, datos: FormData) => Promise<{ error?: string; codigo?: boolean }>;

/** El ingreso al panel. Cada marca pone su logo y su acción, que es la que firma la cookie. */
export function Puerta({ entrar, logo }: { entrar: Entrar; logo: { src: string; alt: string; ancho: number; alto: number } }) {
  const router = useRouter();
  const params = useSearchParams();
  const [error, setError] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [pideCodigo, setPideCodigo] = React.useState(false);

  /*
   * Las credenciales ya no se comparan aqui: eso las publicaba en el bundle.
   * Este formulario solo las envia; quien decide es el servidor, que responde
   * con una cookie de sesion firmada.
   */
  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const result = await entrar(undefined, new FormData(e.currentTarget));
      if (result.codigo) setPideCodigo(true);
      if (result.error) setError(result.error);
      else if (!result.codigo) {
        /*
         * Volver a donde se iba, si el portero lo apunto al mandarnos aqui.
         * Se vuelve a comprobar en el cliente aunque el proxy ya lo valide:
         * este valor llega por la barra de direcciones y cualquiera puede
         * escribirlo a mano.
         */
        const next = params.get("next");
        const seguro = next && next.startsWith("/admin/") && !next.startsWith("//");
        router.replace(seguro ? next : "/admin");
      }
    } catch {
      setError("No se pudo contactar al servidor. Intente de nuevo.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="pnl-puerta">
      {/* Los cuatro colores de la página, y alguien de los que va a usar esto. */}
      <div className="pnl-puerta__plano" aria-hidden="true">
        <i /><i /><i /><i />
        <Persona nombre="carpeta" ancho={700} alto={1031} />
      </div>

      <main className="pnl-puerta__hoja">
        <Image src={logo.src} alt={logo.alt} width={logo.ancho} height={logo.alto} priority />
        <h1>Entrar al panel</h1>

        <form onSubmit={handleLogin}>
          {/* Los dos primeros se quedan en el formulario: viajan otra vez junto con el código. */}
          <div hidden={pideCodigo}>
          <label htmlFor="username">Usuario</label>
          <input id="username" name="username" type="text" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} required />

          <label htmlFor="password">Contraseña</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required />

          {/* Sesion larga, opcional y apagada por defecto. Marcarla es lo que
              hace utilizable el panel instalado como aplicacion: sin ella la
              sesion muere en ocho horas y hay que entrar cada manana. En un
              equipo compartido, no marcarla. */}
          <label className="pnl-puerta__recordar">
            <input name="recordar" type="checkbox" />
            Mantener la sesión iniciada en este dispositivo
          </label>
          </div>

          {pideCodigo && (
            <>
              <label htmlFor="codigo">El código de tu aplicación de verificación</label>
              <input id="codigo" name="codigo" type="text" autoComplete="one-time-code" autoCapitalize="characters" autoCorrect="off" spellCheck={false} maxLength={12} required autoFocus aria-describedby="codigo-ayuda" />
              <p id="codigo-ayuda" className="mb-5 text-[0.9375rem]">Si no tienes el celular, escribe uno de tus códigos de respaldo.</p>
            </>
          )}

          {error && <p role="alert" className="pnl-puerta__error">{error}</p>}

          <button type="submit" disabled={loading}>{loading ? "Verificando…" : "Entrar"}</button>
        </form>
      </main>
    </div>
  );
}
