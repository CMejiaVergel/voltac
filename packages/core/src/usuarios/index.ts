import { getDB } from "../db";
import { adminConfig, hashPassword, hashObsoleto, verifyPassword, type SessionPayload } from "../auth";
import { MARCA_ETIQUETA, ROL_ETIQUETA, esMarca, esRol, type Marca, type Rol } from "../roles";

/**
 * Cuentas del panel.
 *
 * Vive aparte de `auth.ts` para mantener separadas dos cosas distintas: allí se
 * verifica una firma, aquí se decide *quién* entra y con qué permisos. Esa
 * separación también deja `auth.ts` libre de dependencias nativas, que es lo
 * que permite importarlo desde cualquier sitio sin arrastrar SQLite.
 */

export interface Usuario {
  id: number;
  usuario: string;
  nombre: string;
  rol: Rol;
  activo: boolean;
  creado_en: string;
  ultimo_acceso: string | null;
  /**
   * Puesto con el que se presenta ante un cliente.
   *
   * No es decorativo: cuando un asesor atiende una conversación, el asistente
   * habla con SU nombre y SU cargo. Hasta ahora se presentaba siempre como la
   * misma persona, lo cual deja de servir en cuanto atiende alguien más.
   */
  cargo: string | null;
  telefono: string | null;
  /**
   * A que linea de negocio pertenece la cuenta.
   *
   * `ambas` es lo normal para quien trabaja en la empresa entera. Limitarla a
   * una marca es lo que hace que un operador de Energy no pueda entrar al panel
   * de Systems: la tabla de usuarios es una sola y las dos aplicaciones la
   * comparten, asi que sin este campo la cuenta serviria en los dos sitios.
   */
  marca: Marca;
  documento: string | null;
}

/**
 * Siembra la cuenta del propietario a partir de las variables de entorno.
 *
 * Sin esto, el primer despliegue con la tabla vacía dejaría el panel
 * inaccesible: no habría usuarios y no habría por dónde crear el primero. Se
 * ejecuta antes de cada intento de acceso y no hace nada si ya hay alguien, así
 * que también repara el caso de haber borrado todas las cuentas por error.
 *
 * La contraseña llega en el formato antiguo —SHA-256 sin sal— porque es lo que
 * hay en el entorno. `verifyPassword` lo acepta y lo migra a PBKDF2 la primera
 * vez que el propietario entra.
 */
async function asegurarSemilla(): Promise<void> {
  const db = await getDB();
  const fila = await db.get<{ c: number }>("SELECT COUNT(*) c FROM sys.usuarios");
  if ((fila?.c ?? 0) > 0) return;

  const config = adminConfig();
  if (!config) return;

  await db.run(
    `INSERT OR IGNORE INTO sys.usuarios (usuario, nombre, password_hash, rol)
     VALUES (?, ?, ?, 'propietario')`,
    [config.username, "Propietario", config.passwordHash],
  );
}

export interface ResultadoAcceso {
  usuario: string;
  nombre: string;
  rol: Rol;
}

/**
 * Comprueba credenciales. Devuelve `null` en cualquier fallo, sin distinguir
 * entre usuario inexistente, contraseña incorrecta y cuenta desactivada: decirle
 * a quien prueba cuál de las tres fue le confirma la mitad del trabajo.
 */
export async function autenticar(
  usuario: string,
  password: string,
): Promise<ResultadoAcceso | null> {
  await asegurarSemilla();

  const db = await getDB();
  const fila = await db.get<{
    id: number;
    usuario: string;
    nombre: string;
    password_hash: string;
    rol: string;
    activo: number;
  }>(`SELECT id, usuario, nombre, password_hash, rol, activo FROM sys.usuarios WHERE usuario = ?`, [
    usuario.trim(),
  ]);

  if (!fila || !fila.activo) {
    // Se compara igualmente contra un hash de descarte para que un usuario
    // inexistente no responda antes que uno real: la diferencia de tiempo
    // bastaría para ir descubriendo qué nombres existen.
    await verifyPassword(password, "pbkdf2$210000$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA");
    return null;
  }

  if (!(await verifyPassword(password, fila.password_hash))) return null;
  if (!esRol(fila.rol)) return null;

  // Al entrar con un hash del formato antiguo se guarda ya en PBKDF2. La
  // migración ocurre sola, sin pedirle a nadie que cambie su contraseña.
  if (hashObsoleto(fila.password_hash)) {
    await db.run("UPDATE sys.usuarios SET password_hash = ? WHERE id = ?", [
      await hashPassword(password),
      fila.id,
    ]);
  }

  await db.run("UPDATE sys.usuarios SET ultimo_acceso = datetime('now') WHERE id = ?", [fila.id]);

  return { usuario: fila.usuario, nombre: fila.nombre || fila.usuario, rol: fila.rol };
}

/**
 * Confirma la contraseña de una cuenta sin abrir sesión.
 *
 * Es el segundo paso de las acciones destructivas: quien ya está dentro vuelve
 * a escribir su clave antes de borrar algo. Se comprueba contra la cuenta de
 * quien actúa y no contra una clave maestra compartida, para que la auditoría
 * pueda decir quién confirmó.
 */
export async function confirmarPassword(usuario: string, password: string): Promise<boolean> {
  const db = await getDB();
  const fila = await db.get<{ password_hash: string; activo: number }>(
    "SELECT password_hash, activo FROM sys.usuarios WHERE usuario = ?",
    [usuario],
  );
  if (!fila || !fila.activo) return false;
  return verifyPassword(password, fila.password_hash);
}

/**
 * Estado vigente de una cuenta, para comprobarlo en cada petición protegida.
 *
 * El token de sesión dice quién es y qué rol tenía **al entrar**. Esto dice qué
 * es ahora. La diferencia importa el día que hay que retirarle el acceso a
 * alguien: sin esta consulta, su cookie seguiría sirviendo hasta ocho horas
 * después de desactivar la cuenta.
 */
export interface EstadoCuenta {
  rol: Rol;
  activo: boolean;
  marca: Marca;
  /** Cuándo cambió su contraseña, en segundos; 0 si nunca. */
  claveEn: number;
  /** Tiene activa la verificación en dos pasos. */
  doble: boolean;
}

export async function estadoDeCuenta(usuario: string): Promise<EstadoCuenta | null> {
  const db = await getDB();
  const fila = await db.get<{ rol: string; activo: number; marca: string | null; clave_en: number | null; doble: number }>(
    "SELECT rol, activo, marca, clave_en, doble IS NOT NULL AS doble FROM sys.usuarios WHERE usuario = ?",
    [usuario],
  );
  if (!fila || !esRol(fila.rol)) return null;
  // Una marca ilegible se trata como la mas restrictiva que no rompe nada:
  // 'ambas' es lo que tenian las cuentas anteriores a esta columna.
  return {
    rol: fila.rol,
    activo: Boolean(fila.activo),
    marca: esMarca(fila.marca) ? fila.marca : "ambas",
    claveEn: fila.clave_en ?? 0,
    doble: Boolean(fila.doble),
  };
}

/**
 * Si una sesión todavía vale: la cuenta sigue activa, con el mismo rol, y no se le ha cambiado la
 * contraseña desde que entró; y si usa dos pasos, esa sesión pasó por los dos. Cambiarla sin cerrar lo que ya estaba abierto no saca a nadie.
 */
export function sigueVigente(sesion: SessionPayload, cuenta: EstadoCuenta | null): cuenta is EstadoCuenta {
  return !!cuenta?.activo && cuenta.rol === sesion.rol && sesion.iat >= cuenta.claveEn && (!cuenta.doble || sesion.dos === true);
}

export async function listarUsuarios(): Promise<Usuario[]> {
  await asegurarSemilla();
  const db = await getDB();
  const filas = await db.all<
    {
      id: number;
      usuario: string;
      nombre: string;
      rol: string;
      activo: number;
      creado_en: string;
      ultimo_acceso: string | null;
      cargo: string | null;
      telefono: string | null;
      documento: string | null;
      marca: string | null;
    }[]
  >(`SELECT id, usuario, nombre, rol, activo, creado_en, ultimo_acceso, cargo, telefono, documento, marca
     FROM sys.usuarios ORDER BY rol, usuario`);

  return filas
    .filter((f) => esRol(f.rol))
    .map((f) => ({
      ...f,
      rol: f.rol as Rol,
      activo: Boolean(f.activo),
      marca: esMarca(f.marca) ? f.marca : ("ambas" as Marca),
    }));
}

export async function crearUsuario(datos: {
  usuario: string;
  nombre: string;
  password: string;
  rol: Rol;
  marca?: Marca;
  cargo?: string;
  telefono?: string;
  documento?: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const usuario = datos.usuario.trim();
  if (usuario.length < 3) return { ok: false, error: "El usuario debe tener al menos 3 caracteres." };
  if (datos.password.length < 10)
    return { ok: false, error: "La contraseña debe tener al menos 10 caracteres." };
  if (!esRol(datos.rol)) return { ok: false, error: "Rol desconocido." };

  const marca: Marca = esMarca(datos.marca) ? datos.marca : "ambas";
  /* El propietario dirige la empresa, no una marca. Permitir un propietario
     limitado a una linea dejaria la plataforma sin nadie que la vea entera. */
  if (datos.rol === "propietario" && marca !== "ambas") {
    return { ok: false, error: "El propietario no se puede limitar a una sola marca." };
  }

  const db = await getDB();
  const existe = await db.get("SELECT 1 FROM sys.usuarios WHERE usuario = ?", [usuario]);
  if (existe) return { ok: false, error: "Ese usuario ya existe." };

  await db.run(
    `INSERT INTO sys.usuarios (usuario, nombre, password_hash, rol, marca, cargo, telefono, documento)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      usuario,
      datos.nombre.trim(),
      await hashPassword(datos.password),
      datos.rol,
      marca,
      datos.cargo?.trim() || null,
      datos.telefono?.trim() || null,
      datos.documento?.trim() || null,
    ],
  );
  return { ok: true };
}

const ROTULO = { nombre: "nombre", cargo: "cargo", telefono: "teléfono", documento: "documento" } as const;

/**
 * Cambia los datos, el rol o la marca de una cuenta. Devuelve qué cambió, para el registro.
 *
 * Con otro rol la sesión que tenga abierta deja de servir y al entrar ve su menú nuevo.
 */
export async function actualizarDatos(
  id: number,
  datos: { nombre?: string; cargo?: string; telefono?: string; documento?: string; rol?: Rol; marca?: Marca },
): Promise<{ ok: true; cambios: string } | { ok: false; error: string }> {
  const db = await getDB();
  const antes = await db.get("SELECT * FROM sys.usuarios WHERE id = ?", [id]);
  if (!antes) return { ok: false, error: "Esa cuenta ya no existe." };

  const rol = datos.rol ?? (antes.rol as Rol);
  const marca = rol === "propietario" ? "ambas" : (datos.marca ?? (antes.marca as Marca));
  if (!esRol(rol) || !esMarca(marca)) return { ok: false, error: "Elige el rol y la marca." };
  if (rol !== antes.rol && antes.rol === "propietario" && !(await hayOtroPropietario(id))) {
    return { ok: false, error: "Es el único propietario activo. Nombra a otro antes de cambiarle el rol." };
  }

  const cambios: string[] = [];
  const nuevos: Record<string, string | null> = { rol, marca };
  if (rol !== antes.rol) cambios.push(`rol: ${ROL_ETIQUETA[antes.rol as Rol] ?? antes.rol} → ${ROL_ETIQUETA[rol]}`);
  if (marca !== antes.marca) cambios.push(`marca: ${MARCA_ETIQUETA[antes.marca as Marca] ?? antes.marca} → ${MARCA_ETIQUETA[marca]}`);
  for (const k of Object.keys(ROTULO) as (keyof typeof ROTULO)[]) {
    if (datos[k] === undefined) continue;
    const valor = String(datos[k]).trim();
    if (valor === (antes[k] ?? "")) continue;
    // El nombre no admite nulo; los demás, sin dato, quedan vacíos.
    nuevos[k] = valor || (k === "nombre" ? "" : null);
    cambios.push(ROTULO[k]);
  }
  if (cambios.length) {
    const claves = Object.keys(nuevos);
    await db.run(`UPDATE sys.usuarios SET ${claves.map((c) => `${c} = ?`).join(", ")} WHERE id = ?`, [...Object.values(nuevos), id]);
  }
  return { ok: true, cambios: cambios.join(", ") };
}

export async function cambiarPassword(id: number, password: string): Promise<boolean> {
  if (password.length < 10) return false;
  const db = await getDB();
  await db.run("UPDATE sys.usuarios SET password_hash = ?, clave_en = ? WHERE id = ?", [
    await hashPassword(password),
    Math.floor(Date.now() / 1000),
    id,
  ]);
  return true;
}

/** Sin un propietario activo no quedaría nadie que pudiera volver a abrir el panel. */
async function hayOtroPropietario(id: number): Promise<boolean> {
  const db = await getDB();
  const otros = await db.get<{ c: number }>(
    "SELECT COUNT(*) c FROM sys.usuarios WHERE rol = 'propietario' AND activo = 1 AND id <> ?",
    [id],
  );
  return (otros?.c ?? 0) > 0;
}

/**
 * Activa o desactiva una cuenta.
 *
 * Surte efecto en la siguiente petición: el proxy contrasta cada acceso a una
 * ruta protegida contra este campo, así que una sesión abierta se corta sola
 * sin esperar a que caduque la cookie. Nunca deja a la empresa sin
 * propietarios activos.
 */
export async function cambiarEstado(id: number, activo: boolean): Promise<boolean> {
  if (!activo && !(await hayOtroPropietario(id))) return false;
  const db = await getDB();
  await db.run("UPDATE sys.usuarios SET activo = ? WHERE id = ?", [activo ? 1 : 0, id]);
  return true;
}

/** Anota una acción en el registro de auditoría. Nunca lanza: registrar no puede romper la operación. */
export async function auditar(entrada: {
  usuario: string | null;
  rol: string | null;
  vertical?: string;
  accion: string;
  detalle?: string;
  ip?: string;
}): Promise<void> {
  try {
    const db = await getDB();
    await db.run(
      `INSERT INTO sys.auditoria (usuario, rol, vertical, accion, detalle, ip)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        entrada.usuario,
        entrada.rol,
        entrada.vertical ?? null,
        entrada.accion,
        entrada.detalle ?? null,
        entrada.ip ?? null,
      ],
    );
  } catch {
    /* el registro es secundario */
  }
}

export interface Actividad {
  id: number;
  at: string;
  usuario: string | null;
  vertical: string | null;
  accion: string;
  detalle: string | null;
  ip: string | null;
}

/** Lo último que ha pasado en el panel. `antes` es la última fila que ya se vio, para seguir hacia atrás. */
export async function listarActividad({ usuario = "", antes = 0, cuantas = 60 }: { usuario?: string; antes?: number; cuantas?: number }): Promise<Actividad[]> {
  const db = await getDB();
  return db.all(
    `SELECT id, at, usuario, vertical, accion, detalle, ip FROM sys.auditoria
     WHERE (? = '' OR usuario = ? COLLATE NOCASE) AND (? = 0 OR id < ?) ORDER BY id DESC LIMIT ?`,
    [usuario, usuario, antes, antes, cuantas],
  );
}
