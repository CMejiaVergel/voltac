"use server";

import { revalidatePath } from "next/cache";
import { confirmarAccionSensible } from "@voltac/core/confirmar";
import { SIN_PERMISO, conPermiso, type Persona } from "@voltac/core/permiso";
import { auditar } from "@voltac/core/usuarios";
import { ajustes, aUniversal, baseCorreos, cifrar, correoDe, descifrar, leerJson, type FilaAjustes } from "@/lib/correos/base";
import { conDescarga, entender, enviarPendientes, mensaje, transporte } from "@/lib/correos/cola";
import { RESEND, TIPOS_BLOQUE, esCorreo, faltaEn, limpiarCorreo, type Ajustes, type BloqueCorreo, type Contacto, type Correo } from "@/lib/correos/tipos";

type Hecho = { error?: string };
const RUTA = "/admin/correos";

/** Todas pasan por aquí: comprueba el permiso, y si algo revienta lo dice en vez de dejar el botón mudo. */
async function como<T extends object>(hacer: (p: Persona) => Promise<T>): Promise<T | { error: string }> {
  const persona = await conPermiso(RUTA);
  if (!persona) return { error: SIN_PERMISO };
  try {
    return await hacer(persona);
  } catch (e) {
    console.error("[correos]", e);
    return { error: "Algo falló en el servidor. Intenta de nuevo." };
  }
}
const listo = (): Hecho => {
  revalidatePath(RUTA);
  return {};
};
const anotar = (p: Persona, accion: string, detalle: string) => auditar({ usuario: p.usuario, rol: p.rol, vertical: "systems", accion, detalle });
const corto = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);
const etiquetasLimpias = (v: unknown) => (Array.isArray(v) ? [...new Set(v.map((e) => corto(e, 40)).filter(Boolean))].slice(0, 20) : []);

/** Solo lo que un correo puede tener: esto llega del navegador. */
function correoLimpio(c: Correo): Correo {
  const bloques = (Array.isArray(c?.bloques) ? c.bloques : []).slice(0, 40).filter((b) => TIPOS_BLOQUE.includes(b?.tipo));
  return {
    asunto: corto(c?.asunto, 160).replace(/[\r\n]+/g, " "),
    previo: corto(c?.previo, 200),
    titular: corto(c?.titular, 160),
    tono: corto(c?.tono, 20),
    bloques: bloques.map((b) => {
      const sale: BloqueCorreo = { tipo: b.tipo };
      for (const k of ["texto", "url", "imagen", "alt", "titulo"] as const) if (b[k]) sale[k] = corto(b[k], k === "texto" ? 6000 : 600);
      return sale;
    }),
  };
}

/* ── Contactos ─────────────────────────────────────────────────────── */

export async function agregarContactos(lista: { email: string; nombre?: string; empresa?: string }[], etiquetas: string[], permiso: string): Promise<{ error?: string; nuevos?: number; repetidos?: number }> {
  return como(async (p) => {
    const como_ = corto(permiso, 300);
    if (como_.length < 8) return { error: "Escribe cómo te dieron permiso: la ley pide poder demostrarlo." };
    if (!Array.isArray(lista) || !lista.length || lista.length > 5000) return { error: "Pega entre 1 y 5.000 correos." };
    const db = await baseCorreos();
    const puestas = etiquetasLimpias(etiquetas);
    let nuevos = 0;
    let repetidos = 0;
    for (const c of lista) {
      const email = limpiarCorreo(c?.email);
      if (!esCorreo(email)) continue;
      const { changes } = await db.run("INSERT OR IGNORE INTO correo_contactos (email, nombre, empresa, origen, etiquetas, permiso_texto) VALUES (?, ?, ?, 'Agregado en el panel', ?, ?)", [email, corto(c.nombre, 120), corto(c.empresa, 160), JSON.stringify(puestas), `${como_} (lo anotó ${p.nombre})`]);
      if (changes) nuevos++;
      else {
        // Ya estaba: suma las etiquetas y completa lo que faltaba. Quien se dio de baja sigue de baja.
        const antes = (await db.get("SELECT id, etiquetas FROM correo_contactos WHERE email = ?", [email]))!;
        await db.run("UPDATE correo_contactos SET etiquetas = ?, nombre = CASE WHEN nombre = '' THEN ? ELSE nombre END, empresa = CASE WHEN empresa = '' THEN ? ELSE empresa END WHERE id = ?", [JSON.stringify([...new Set([...leerJson<string[]>(antes.etiquetas, []), ...puestas])]), corto(c.nombre, 120), corto(c.empresa, 160), antes.id]);
        repetidos++;
      }
    }
    if (!nuevos && !repetidos) return { error: "Ninguno de esos correos está bien escrito." };
    await anotar(p, "correos_contactos_agregados", `${nuevos} nuevos, ${repetidos} que ya estaban`);
    listo();
    return { nuevos, repetidos };
  });
}

export async function guardarContacto(id: number, d: Pick<Contacto, "nombre" | "empresa" | "etiquetas">): Promise<Hecho> {
  return como(async () => {
    await (await baseCorreos()).run("UPDATE correo_contactos SET nombre = ?, empresa = ?, etiquetas = ? WHERE id = ?", [corto(d.nombre, 120), corto(d.empresa, 160), JSON.stringify(etiquetasLimpias(d.etiquetas)), id]);
    return listo();
  });
}

/** De la lista de novedades. No hay vuelta desde el panel: quien pidió no recibir más es quien puede volver a pedirlo. */
export async function darDeBaja(ids: number[]): Promise<Hecho> {
  return como(async (p) => {
    const db = await baseCorreos();
    for (const id of ids) await db.run("UPDATE correo_contactos SET estado = 'baja', baja_en = COALESCE(baja_en, datetime('now')) WHERE id = ?", [id]);
    await anotar(p, "correos_baja", `${ids.length} contactos`);
    return listo();
  });
}

export async function borrarContactos(ids: number[], clave: string): Promise<Hecho> {
  return como(async () => {
    const r = await confirmarAccionSensible(clave, "correos_contactos_borrados", `${ids.length} contactos`);
    if (!r.ok) return { error: r.error };
    const db = await baseCorreos();
    for (const id of ids) {
      await db.run("UPDATE correo_envios SET estado = 'omitido' WHERE contacto_id = ? AND estado = 'pendiente'", [id]);
      await db.run("DELETE FROM correo_contactos WHERE id = ?", [id]);
    }
    return listo();
  });
}

/* ── Plantillas ────────────────────────────────────────────────────── */

export async function guardarPlantilla(id: number | null, nombre: string, c: Correo): Promise<Hecho & { id?: number }> {
  return como(async () => {
    const n = corto(nombre, 80);
    if (!n) return { error: "Ponle un nombre a la plantilla." };
    const db = await baseCorreos();
    const correo = correoLimpio(c);
    if (id) {
      const antes = await db.get("SELECT recurso FROM correo_plantillas WHERE id = ?", [id]);
      if (!antes) return { error: "Esa plantilla ya no está." };
      // La que entrega un documento sale sola: no puede quedar a medias.
      const falta = antes.recurso && faltaEn(correo);
      if (falta) return { error: falta };
      await db.run("UPDATE correo_plantillas SET nombre = ?, correo = ?, actualizado_en = datetime('now') WHERE id = ?", [n, JSON.stringify(correo), id]);
      listo();
      return { id };
    }
    const { lastID } = await db.run("INSERT INTO correo_plantillas (nombre, correo) VALUES (?, ?)", [n, JSON.stringify(correo)]);
    listo();
    return { id: lastID };
  });
}

export async function borrarPlantilla(id: number): Promise<Hecho> {
  return como(async () => {
    const { changes } = await (await baseCorreos()).run("DELETE FROM correo_plantillas WHERE id = ? AND recurso IS NULL", [id]);
    return changes ? listo() : { error: "Esa plantilla entrega un documento de la página y no se puede borrar." };
  });
}

/* ── Envíos ────────────────────────────────────────────────────────── */

export async function guardarCampana(id: number | null, nombre: string, c: Correo, etiquetas: string[]): Promise<Hecho & { id?: number }> {
  return como(async (p) => {
    const db = await baseCorreos();
    const correo = correoLimpio(c);
    const datos = [corto(nombre, 80) || correo.asunto.slice(0, 80) || "Sin nombre", JSON.stringify(correo), JSON.stringify(etiquetasLimpias(etiquetas))];
    if (id) {
      // Guardar uno programado lo devuelve a borrador: así nada sale con un cambio a medias.
      const { changes } = await db.run("UPDATE correo_campanas SET nombre = ?, correo = ?, etiquetas = ?, estado = 'borrador', sale_en = NULL, actualizado_en = datetime('now') WHERE id = ? AND estado IN ('borrador','programada')", [...datos, id]);
      if (!changes) return { error: "Ese envío ya empezó a salir y no se puede cambiar." };
      listo();
      return { id };
    }
    const { lastID } = await db.run("INSERT INTO correo_campanas (nombre, correo, etiquetas, creado_por) VALUES (?, ?, ?, ?)", [...datos, p.nombre]);
    listo();
    return { id: lastID };
  });
}

/** `cuando` vacío: ya mismo. Si no, la hora de Colombia que se escogió. */
export async function programarCampana(id: number, cuando: string): Promise<Hecho> {
  return como(async (p) => {
    const db = await baseCorreos();
    const fila = await db.get("SELECT nombre, correo FROM correo_campanas WHERE id = ? AND estado IN ('borrador','programada')", [id]);
    if (!fila) return { error: "Ese envío ya empezó a salir." };
    const falta = faltaEn(correoDe(fila.correo));
    if (falta) return { error: falta };
    if (!(await ajustes()).conectado) return { error: "Primero conecta el servicio de correo en Ajustes." };
    const sale = cuando ? aUniversal(cuando) : null;
    if (cuando && !sale) return { error: "Revisa la fecha y la hora." };
    if (sale && +new Date(`${sale.replace(" ", "T")}Z`) < Date.now() - 6e4) return { error: "Esa hora ya pasó. Escoge una más adelante." };
    await db.run("UPDATE correo_campanas SET estado = 'programada', sale_en = COALESCE(?, datetime('now')) WHERE id = ?", [sale, id]);
    await anotar(p, sale ? "correos_envio_programado" : "correos_envio", fila.nombre);
    if (!sale) void enviarPendientes();
    return listo();
  });
}

const PASOS = {
  pausar: ["pausada", ["enviando"]],
  seguir: ["enviando", ["pausada"]],
  desprogramar: ["borrador", ["programada"]],
} as const;
export async function moverCampana(id: number, paso: keyof typeof PASOS): Promise<Hecho> {
  return como(async (p) => {
    if (!Object.hasOwn(PASOS, paso)) return { error: "No se puede." };
    const [a, de] = PASOS[paso];
    const { changes } = await (await baseCorreos()).run(`UPDATE correo_campanas SET estado = ?${a === "borrador" ? ", sale_en = NULL" : ""} WHERE id = ? AND estado IN (${de.map(() => "?").join()})`, [a, id, ...de]);
    if (!changes) return { error: "Ese envío ya cambió. Actualiza la página." };
    await anotar(p, `correos_${paso}`, `envío ${id}`);
    if (paso === "seguir") void enviarPendientes();
    return listo();
  });
}

/** Deja de enviar lo que falta y lo da por terminado. */
export async function detenerCampana(id: number): Promise<Hecho> {
  return como(async (p) => {
    const db = await baseCorreos();
    const { changes } = await db.run("UPDATE correo_campanas SET estado = 'enviada', terminada_en = datetime('now') WHERE id = ? AND estado IN ('enviando','pausada')", [id]);
    if (!changes) return { error: "Ese envío ya terminó." };
    await db.run("UPDATE correo_envios SET estado = 'omitido', error = 'Se detuvo el envío' WHERE campana_id = ? AND estado = 'pendiente'", [id]);
    await anotar(p, "correos_envio_detenido", `envío ${id}`);
    return listo();
  });
}

export async function borrarCampana(id: number): Promise<Hecho> {
  return como(async () => {
    const { changes } = await (await baseCorreos()).run("DELETE FROM correo_campanas WHERE id = ? AND estado IN ('borrador','programada')", [id]);
    return changes ? listo() : { error: "Un envío que ya salió se queda en el historial." };
  });
}

export interface Detalle {
  email: string;
  nombre: string;
  estado: string;
  error: string | null;
  enviado_en: string | null;
  clic_en: string | null;
}
export async function detalleCampana(id: number): Promise<{ error?: string; filas?: Detalle[] }> {
  return como(async () => ({
    filas: await (await baseCorreos()).all<Detalle[]>(
      `SELECT COALESCE(k.email, 'Contacto borrado') email, COALESCE(k.nombre, '') nombre, e.estado, e.error, e.enviado_en, e.clic_en
       FROM correo_envios e LEFT JOIN correo_contactos k ON k.id = e.contacto_id WHERE e.campana_id = ?
       ORDER BY CASE e.estado WHEN 'fallido' THEN 0 WHEN 'pendiente' THEN 1 ELSE 2 END, e.clic_en IS NULL, e.id LIMIT 2000`,
      [id],
    ),
  }));
}

/** Una copia a tu correo, tal como le llegaría a los demás. */
export async function enviarPrueba(c: Correo, para: string, recurso: string | null): Promise<Hecho> {
  return como(async (p) => {
    const destino = limpiarCorreo(para);
    if (!esCorreo(destino)) return { error: "Revisa el correo al que va la prueba." };
    const correo = correoLimpio(c);
    const falta = faltaEn(correo);
    if (falta) return { error: falta };
    const a = await ajustes();
    const clave = descifrar(a.clave);
    if (!a.conectado || !clave) return { error: "Primero conecta el servicio de correo en Ajustes." };
    const t = transporte(a, clave);
    try {
      const m = mensaje(a, destino, recurso ? conDescarga(correo, "/blog/que-es-un-pid") : correo, { nombre: p.nombre, motivo: "Es una prueba enviada desde el panel. El enlace para darse de baja sale en los de verdad." });
      await t.sendMail({ ...m, subject: `[Prueba] ${m.subject}` });
      return {};
    } catch (e) {
      return { error: entender(e).dice };
    } finally {
      t.close();
    }
  });
}

/* ── Ajustes ───────────────────────────────────────────────────────── */

export async function guardarAjustes(d: Pick<Ajustes, "remitente" | "correo" | "responder" | "servidor" | "puerto" | "por_dia">, clave: string, avisos: string): Promise<Hecho> {
  return como(async (p) => {
    const db = await baseCorreos();
    const antes = await ajustes();
    const correo = limpiarCorreo(d.correo);
    const responder = limpiarCorreo(d.responder);
    const servidor = corto(d.servidor, 120).toLowerCase();
    const porDia = Math.round(Number(d.por_dia));
    if (!esCorreo(correo)) return { error: "Revisa el correo desde el que se envía." };
    const resend = servidor === RESEND;
    if (resend && !responder) return { error: "Escribe dónde llegan las respuestas. Resend solo envía: sin eso, quien responda se queda hablando solo." };
    if (resend && clave && !/^re_\w+$/.test(clave)) return { error: "La clave de Resend empieza por re_. Cópiala completa." };
    if (avisos && !/^whsec_[A-Za-z0-9+/=]+$/.test(avisos)) return { error: "El secreto de los avisos empieza por whsec_. Cópialo completo." };
    if (responder && !esCorreo(responder)) return { error: "Revisa el correo donde llegan las respuestas." };
    const prueba = process.env.CORREOS_DE_PRUEBA === "1" && servidor === "127.0.0.1";
    if (!prueba && !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(servidor)) return { error: "Revisa el nombre del servidor." };
    if (!prueba && ![465, 587].includes(Number(d.puerto))) return { error: "El puerto es 465 o 587." };
    if (!(porDia >= 1 && porDia <= 20000)) return { error: "Los envíos por día van de 1 a 20.000." };
    // La guardada solo sirve para el mismo buzón: con otro servidor se estaría mandando la contraseña a quien no es.
    const misma = correo === antes.correo && servidor === antes.servidor;
    const usar = clave || (misma ? descifrar(antes.clave) : null);
    if (!usar) return { error: resend ? "Pega la clave de Resend." : "Escribe la contraseña del buzón." };

    const a: Pick<FilaAjustes, "servidor" | "puerto" | "correo"> = { servidor, puerto: Number(d.puerto), correo };
    const t = transporte(a, usar);
    try {
      await t.verify();
    } catch (e) {
      return { error: entender(e).clase === "clave" ? resend ? "Resend no aceptó esa clave. Revisa que esté completa y que no la hayas borrado allá." : "El buzón no aceptó esa contraseña. Es la de ese correo, no la del panel." : entender(e).dice };
    } finally {
      t.close();
    }
    await db.run("UPDATE correo_ajustes SET remitente = ?, correo = ?, responder = ?, servidor = ?, puerto = ?, clave = ?, avisos = CASE WHEN ? = '' THEN avisos ELSE ? END, por_dia = ?, conectado = 1, problema = '', espera_hasta = NULL WHERE id = 1", [corto(d.remitente, 60) || "Voltac", correo, responder, servidor, a.puerto, cifrar(usar), avisos, avisos && cifrar(avisos), porDia]);
    await anotar(p, "correos_buzon_conectado", correo);
    void enviarPendientes();
    return listo();
  });
}

export async function desconectar(): Promise<Hecho> {
  return como(async (p) => {
    await (await baseCorreos()).run("UPDATE correo_ajustes SET conectado = 0, clave = '', avisos = '', problema = '' WHERE id = 1");
    await anotar(p, "correos_buzon_desconectado", "");
    return listo();
  });
}
