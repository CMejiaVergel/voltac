"use client";

import * as React from "react";
import { KeyRound, Pencil, Power, ShieldCheck, UserPlus } from "lucide-react";
import { avisar, confirmar, mensajeDe, preguntar } from "../../dialogos";
import { verInstante } from "../../fechas";
import { pedir } from "../../pedir";
import { BotonIcono, Cargando, Fallo } from "../../piezas";
import { MARCA_ETIQUETA, ROL_ETIQUETA } from "../../roles";
import { useSesion } from "../../sesion-cliente";
import { cn } from "../../utils";
import { Actividad } from "./Actividad";
import { Cuenta, claveNueva, entregarClave, type Usuario } from "./Cuenta";

/**
 * Alta y baja de cuentas del panel.
 *
 * Sin esta pantalla, crear la cuenta de un contador exigía entrar por SSH y
 * escribir SQL a mano: suficiente fricción para que en la práctica se acabara
 * compartiendo una sola credencial entre varias personas, que es exactamente lo
 * que los roles vienen a evitar.
 *
 * No hay borrado, solo desactivación. Un usuario borrado deja huérfanas las
 * líneas de auditoría que lo nombran, y el registro de quién hizo qué pierde su
 * valor justo en el caso en que se necesita.
 */
export default function UsuariosPage() {
  const sesion = useSesion();
  const [ver, setVer] = React.useState<"cuentas" | "actividad">("cuentas");
  const [usuarios, setUsuarios] = React.useState<Usuario[] | null>(null);
  const [fallo, setFallo] = React.useState("");
  /** La cuenta que se está editando; `{}` es una nueva. */
  const [abierta, setAbierta] = React.useState<{ cuenta?: Usuario } | null>(null);

  const cargar = React.useCallback(async () => {
    setFallo("");
    try {
      setUsuarios(await pedir<Usuario[]>("/api/usuarios"));
    } catch (e) {
      setFallo(mensajeDe(e));
    }
  }, []);
  React.useEffect(() => void cargar(), [cargar]);
  React.useEffect(() => {
    if (new URLSearchParams(window.location.search).get("ver") === "actividad") setVer("actividad");
  }, []);

  const esMia = (u: Usuario) => u.usuario.toLowerCase() === sesion?.usuario.toLowerCase();

  const alternar = (u: Usuario) =>
    confirmar({
      titulo: `${u.activo ? "¿Desactivar" : "¿Activar"} la cuenta de ${u.nombre || u.usuario}?`,
      texto: u.activo ? "Sale del panel en el acto, aunque lo tenga abierto. Lo que hizo sigue en el registro." : "Vuelve a entrar con su contraseña de antes.",
      aceptar: u.activo ? "Desactivar" : "Activar",
      peligro: u.activo,
      hacer: async () => {
        await pedir("/api/usuarios", { metodo: "PATCH", datos: { id: u.id, activo: !u.activo } });
        avisar(`${u.usuario}: cuenta ${u.activo ? "desactivada" : "activa"}.`);
        await cargar();
      },
    });

  const restablecer = async (u: Usuario) => {
    const clave = await preguntar({
      titulo: `Contraseña nueva para ${u.nombre || u.usuario}`,
      texto: "La que tenía deja de servir y se cierra su sesión donde esté abierta.",
      aceptar: "Cambiarla",
      campo: { etiqueta: "Contraseña, de 10 caracteres o más", valor: claveNueva(), minimo: 10 },
      hacer: async (password) => {
        await pedir("/api/usuarios", { metodo: "PATCH", datos: { id: u.id, password } });
      },
    });
    if (clave) await entregarClave("Contraseña cambiada", u.usuario, clave);
  };

  return (
    <div className="space-y-6">
      <div className="pnl-cartel flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h1 className="text-3xl font-bold text-primary">Usuarios</h1>
          <p className="mt-1 text-sm text-muted-foreground">Quién entra al panel, hasta dónde llega y qué ha hecho.</p>
        </div>
        <button type="button" onClick={() => setAbierta({})} className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-sm font-semibold text-white">
          <UserPlus size={18} /> Nueva cuenta
        </button>
      </div>

      <div className="pnl-segmentos flex w-fit overflow-hidden rounded-lg border border-border">
        {(["cuentas", "actividad"] as const).map((v) => (
          <button key={v} type="button" aria-pressed={ver === v} onClick={() => setVer(v)} className={cn("px-4 py-2 text-sm font-medium transition-colors", ver === v ? "bg-secondary text-white" : "text-muted-foreground hover:bg-secondary/5")}>
            {v === "cuentas" ? "Cuentas" : "Actividad"}
          </button>
        ))}
      </div>

      {fallo && <Fallo texto={fallo} reintentar={() => void cargar()} />}

      {ver === "actividad" ? (
        <Actividad personas={(usuarios ?? []).map((u) => u.usuario)} />
      ) : !usuarios ? (
        !fallo && <Cargando texto="Cargando cuentas…" />
      ) : (
        <div className="pnl-marco overflow-hidden rounded-xl border border-border bg-card shadow-sm">
          <div className="overflow-x-auto">
            <table className="pnl-tabla w-full text-sm">
              <thead className="text-left text-xs font-medium text-muted-foreground">
                <tr>
                  <th className="px-6 py-3">Persona</th>
                  <th className="px-6 py-3">Rol</th>
                  <th className="px-6 py-3">Último acceso</th>
                  <th className="px-6 py-3">Estado</th>
                  <th className="px-6 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {usuarios.map((u) => (
                  <tr key={u.id} className={cn("border-t border-border", !u.activo && "opacity-60")}>
                    <td data-rol="titulo" className="px-6 py-4">
                      {u.nombre || u.usuario} {esMia(u) && <span className="text-sm font-normal text-muted-foreground">(tú)</span>}
                      <span className="block text-sm font-normal text-muted-foreground">{[u.usuario, u.cargo].filter(Boolean).join(" · ")}</span>
                    </td>
                    <td data-t="Rol" className="px-6 py-4">
                      <span className="inline-flex items-center gap-1.5 font-semibold">
                        {u.rol === "propietario" && <ShieldCheck size={15} />}
                        {ROL_ETIQUETA[u.rol]}
                      </span>
                      {u.marca !== "ambas" && <span className="block text-xs text-muted-foreground">{MARCA_ETIQUETA[u.marca]}</span>}
                    </td>
                    <td data-t="Último acceso" className="px-6 py-4 text-muted-foreground">{u.ultimo_acceso ? verInstante(u.ultimo_acceso) : "Nunca ha entrado"}</td>
                    <td data-rol="estado" className="px-6 py-4">
                      <span className={cn("whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium", u.activo ? "border-green-200 bg-green-100 text-green-700" : "border-gray-200 bg-gray-100 text-gray-600")}>
                        {u.activo ? "Activa" : "Desactivada"}
                      </span>
                    </td>
                    <td data-rol="acciones" className="px-6 py-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <BotonIcono titulo={`Editar a ${u.usuario}`} onClick={() => setAbierta({ cuenta: u })}><Pencil size={16} /></BotonIcono>
                        {!esMia(u) && (
                          <>
                            <BotonIcono titulo={`Cambiar la contraseña de ${u.usuario}`} onClick={() => void restablecer(u)}><KeyRound size={16} /></BotonIcono>
                            <BotonIcono titulo={`${u.activo ? "Desactivar" : "Activar"} a ${u.usuario}`} color={u.activo ? "text-destructive hover:bg-destructive/10" : "text-green-600 hover:bg-green-100"} onClick={() => void alternar(u)}><Power size={16} /></BotonIcono>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {abierta && (
        <Cuenta
          cuenta={abierta.cuenta}
          esMia={abierta.cuenta && esMia(abierta.cuenta)}
          alCerrar={() => setAbierta(null)}
          alGuardar={() => {
            setAbierta(null);
            void cargar();
          }}
        />
      )}
    </div>
  );
}
