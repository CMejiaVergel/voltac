import { NextResponse } from "next/server";
import { esMarca, esRol } from "../../roles";
import { sesionActual } from "../../sesion";
import { currentVertical } from "../../vertical";
import { actualizarDatos, auditar, cambiarEstado, cambiarPassword, crearUsuario, listarActividad, listarUsuarios } from "../index";

/**
 * Gestión de cuentas del panel.
 *
 * El proxy ya deja pasar solo al propietario —`/api/usuarios` está en el mapa
 * de acceso—, pero aquí se vuelve a leer la sesión por dos razones: para saber
 * a nombre de quién anotar en la auditoría, y porque una ruta que administra
 * cuentas no debería depender de que nadie la saque de esa lista por descuido.
 */

const mal = (error: string, status = 400) => NextResponse.json({ success: false, error }, { status });
const bien = (data: unknown = null) => NextResponse.json({ success: true, data });

async function exigirPropietario() {
  const sesion = await sesionActual();
  return sesion?.rol === "propietario" ? sesion : null;
}

/** Las cuentas o, con `?ver=actividad`, lo que han hecho. */
export async function GET(req: Request) {
  if (!(await exigirPropietario())) return mal("Sin permiso", 403);
  const p = new URL(req.url).searchParams;
  if (p.get("ver") !== "actividad") return bien(await listarUsuarios());
  return bien(await listarActividad({ usuario: p.get("usuario") ?? "", antes: Number(p.get("antes")) || 0 }));
}

export async function POST(req: Request) {
  const sesion = await exigirPropietario();
  if (!sesion) return mal("Sin permiso", 403);

  const datos = await req.json().catch(() => null);
  if (!esRol(datos?.rol)) return mal("Elige el rol.");

  const resultado = await crearUsuario({
    usuario: String(datos.usuario ?? ""),
    nombre: String(datos.nombre ?? ""),
    password: String(datos.password ?? ""),
    rol: datos.rol,
    marca: esMarca(datos.marca) ? datos.marca : "ambas",
    cargo: String(datos.cargo ?? ""),
    telefono: String(datos.telefono ?? ""),
    documento: String(datos.documento ?? ""),
  });
  if (!resultado.ok) return mal(resultado.error);

  await auditar({
    usuario: sesion.sub,
    rol: sesion.rol,
    vertical: currentVertical(),
    accion: "usuario_creado",
    detalle: `${String(datos.usuario).trim()} (${datos.rol}${datos.marca && datos.marca !== "ambas" ? `, ${datos.marca}` : ""})`,
  });
  return bien();
}

/** Cambia los datos, la contraseña o si la cuenta está activa: lo que llegue. */
export async function PATCH(req: Request) {
  const sesion = await exigirPropietario();
  if (!sesion) return mal("Sin permiso", 403);

  const { id, password, activo, datos } = (await req.json().catch(() => null)) ?? {};
  const cuenta = (await listarUsuarios()).find((u) => u.id === id);
  if (!cuenta) return mal("Esa cuenta ya no existe.", 404);
  const esMia = cuenta.usuario.toLowerCase() === sesion.sub.toLowerCase();
  const anotar = (accion: string, detalle = cuenta.usuario) =>
    auditar({ usuario: sesion.sub, rol: sesion.rol, vertical: currentVertical(), accion, detalle });

  if (datos && typeof datos === "object") {
    // Quien se quita su propio rol pierde esta pantalla y no puede devolvérselo.
    if (esMia && datos.rol && datos.rol !== cuenta.rol) return mal("Tu propio rol lo tiene que cambiar otro propietario.");
    const r = await actualizarDatos(cuenta.id, datos);
    if (!r.ok) return mal(r.error);
    if (r.cambios) await anotar("usuario_cambiado", `${cuenta.usuario}: ${r.cambios}`);
  }

  if (typeof password === "string") {
    if (esMia) return mal("La tuya se cambia desde tu nombre, en el menú: pide la actual.");
    if (!(await cambiarPassword(cuenta.id, password))) return mal("La contraseña debe tener al menos 10 caracteres.");
    await anotar("password_restablecida");
  }

  if (typeof activo === "boolean") {
    if (esMia && !activo) return mal("No puedes desactivar tu propia cuenta.");
    if (!(await cambiarEstado(cuenta.id, activo))) return mal("No puedes desactivar al último propietario activo.");
    await anotar(activo ? "usuario_activado" : "usuario_desactivado");
  }

  return bien();
}
