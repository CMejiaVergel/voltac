"use client";

import * as React from "react";
import { avisar, confirmar, mensajeDe } from "../../dialogos";
import { pedir } from "../../pedir";
import { CAMPO, Campo, PieFormulario, Ventana } from "../../piezas";
import { MARCAS, MARCA_ETIQUETA, ROLES, ROL_DESCRIPCION, ROL_ETIQUETA, type Marca, type Rol } from "../../roles";

export interface Usuario {
  id: number;
  usuario: string;
  nombre: string;
  rol: Rol;
  marca: Marca;
  activo: boolean;
  cargo: string | null;
  telefono: string | null;
  documento: string | null;
  ultimo_acceso: string | null;
}

/** Sin letras que se confundan al dictarla: ni «l» con «1» ni «o» con «0». */
export function claveNueva(): string {
  const letras = "abcdefghjkmnpqrstuvwxyz23456789";
  const azar = crypto.getRandomValues(new Uint32Array(16));
  return Array.from(azar, (n, i) => (i && i % 4 === 0 ? "-" : "") + letras[n % letras.length]).join("");
}

/** La contraseña se ve una sola vez: después solo se puede cambiar por otra. */
export async function entregarClave(titulo: string, usuario: string, clave: string): Promise<void> {
  const datos = `Usuario: ${usuario}\nContraseña: ${clave}`;
  await confirmar({
    titulo,
    texto: (
      <>
        <p>Pásale estos datos por un medio seguro. La contraseña no se vuelve a mostrar.</p>
        <pre className="mt-3 select-all overflow-x-auto rounded-lg bg-secondary/5 p-3 font-mono text-sm text-foreground">{datos}</pre>
      </>
    ),
    aceptar: "Copiar",
    hacer: async () => {
      await navigator.clipboard.writeText(datos).catch(() => {
        throw new Error("No se pudo copiar. Mantén el dedo sobre los datos y cópialos a mano.");
      });
      avisar("Copiado.");
    },
  });
}

/** Crear una cuenta o cambiar la de alguien. */
export function Cuenta({ cuenta, esMia, alCerrar, alGuardar }: { cuenta?: Usuario; esMia?: boolean; alCerrar: () => void; alGuardar: () => void }) {
  const [inicio] = React.useState(() => ({
    usuario: cuenta?.usuario ?? "",
    nombre: cuenta?.nombre ?? "",
    rol: cuenta?.rol ?? ("operador" as Rol),
    marca: cuenta?.marca ?? ("ambas" as Marca),
    cargo: cuenta?.cargo ?? "",
    telefono: cuenta?.telefono ?? "",
    documento: cuenta?.documento ?? "",
    password: cuenta ? "" : claveNueva(),
  }));
  const [f, setF] = React.useState(inicio);
  const [error, setError] = React.useState("");
  const [guardando, setGuardando] = React.useState(false);
  const pon = (campo: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setF({ ...f, [campo]: e.target.value });
    setError("");
  };
  const marca = f.rol === "propietario" ? "ambas" : f.marca;

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    setError("");
    try {
      const { usuario, password, ...datos } = { ...f, marca };
      if (cuenta) await pedir("/api/usuarios", { metodo: "PATCH", datos: { id: cuenta.id, datos } });
      else await pedir("/api/usuarios", { metodo: "POST", datos: { ...datos, usuario, password } });
      alGuardar();
      if (cuenta) avisar(`${usuario}: cambios guardados.`);
      else void entregarClave("Cuenta creada", usuario.trim(), password);
    } catch (e) {
      setError(mensajeDe(e));
      setGuardando(false);
    }
  };

  return (
    <Ventana titulo={cuenta ? cuenta.nombre || cuenta.usuario : "Nueva cuenta"} detalle={cuenta && `Entra como ${cuenta.usuario}`} ancho="max-w-2xl" cambios={JSON.stringify(f) !== JSON.stringify(inicio)} alCerrar={alCerrar}>
      <form onSubmit={guardar}>
        <div className="pnl-hoja-cuerpo grid gap-4 p-6 md:grid-cols-2">
          <Campo rotulo="Nombre"><input required autoComplete="off" value={f.nombre} onChange={pon("nombre")} className={CAMPO} /></Campo>
          {!cuenta && (
            <Campo rotulo="Usuario para entrar"><input required minLength={3} autoComplete="off" autoCapitalize="none" spellCheck={false} value={f.usuario} onChange={pon("usuario")} className={CAMPO} /></Campo>
          )}
          <Campo rotulo="Rol">
            <select value={f.rol} disabled={esMia} onChange={pon("rol")} className={CAMPO}>
              {ROLES.map((r) => <option key={r} value={r}>{ROL_ETIQUETA[r]}</option>)}
            </select>
          </Campo>
          {/* Una cuenta limitada a una marca no entra al panel de la otra: la tabla de usuarios es
              una sola y sin esto serviría en los dos. */}
          <Campo rotulo="Marca">
            <select value={marca} disabled={f.rol === "propietario"} onChange={pon("marca")} className={CAMPO}>
              {MARCAS.map((m) => <option key={m} value={m}>{MARCA_ETIQUETA[m]}</option>)}
            </select>
          </Campo>
          <p className="text-sm text-muted-foreground md:col-span-2">
            {ROL_DESCRIPCION[f.rol]}
            {esMia && " Tu propio rol lo tiene que cambiar otro propietario."}
          </p>
          <Campo rotulo="Cargo"><input autoComplete="off" value={f.cargo} onChange={pon("cargo")} placeholder="Ej.: Asesora comercial" className={CAMPO} /></Campo>
          <Campo rotulo="Teléfono"><input type="tel" autoComplete="off" value={f.telefono} onChange={pon("telefono")} className={CAMPO} /></Campo>
          <Campo rotulo="Documento"><input autoComplete="off" value={f.documento} onChange={pon("documento")} className={CAMPO} /></Campo>
          {!cuenta && (
            <Campo rotulo="Contraseña inicial"><input required minLength={10} autoComplete="off" spellCheck={false} value={f.password} onChange={pon("password")} className={`${CAMPO} font-mono`} /></Campo>
          )}
        </div>
        <PieFormulario guardando={guardando} texto={cuenta ? "Guardar cambios" : "Crear cuenta"} error={error} />
      </form>
    </Ventana>
  );
}
