"use server";

import { revalidatePath } from "next/cache";
import { esDia, hoy } from "@voltac/core/fechas";
import { guardarFoto } from "@voltac/core/uploads/guardar";
import { SIN_PERMISO, conPermiso, type Persona } from "@voltac/core/permiso";
import { puedeAcceder } from "@voltac/core/roles";
import { auditar } from "@voltac/core/usuarios";
import { currentVertical } from "@voltac/core/vertical";
import { aUniversal } from "@/lib/correos/base";
import { TONOS } from "@voltac/core/gestion/comun";
import { ajustesBandeja, baseBandeja, leerJson, misBuzones, puedeBuzon } from "@/lib/bandeja/base";
import { AJUSTES, DISENOS, FIRMA_VACIA, type Ajustes, type Ausente, type DatosFirma, type Regla, type ReunionDelCorreo } from "@/lib/bandeja/comun";
import { aplicarReglas, cambiar, citarAsistente, clasificar, copiar } from "@/lib/bandeja/copiar";
import * as envio from "@/lib/bandeja/enviar";
import { conversacion, mios } from "@/lib/bandeja/mensajes";
import { conectar, dichoDe, olvidar, zoho } from "@/lib/bandeja/zoho";

export interface Respuesta {
  error?: string;
  id?: number;
  sale?: string;
}

async function yo(trabajo: (quien: Persona) => Promise<Respuesta | void>, soloDueno = false): Promise<Respuesta> {
  const quien = await conPermiso("/admin/bandeja");
  if (!quien || (soloDueno && quien.rol !== "propietario")) return { error: SIN_PERMISO };
  try {
    return (await trabajo(quien)) ?? {};
  } catch (e) {
    console.error("[bandeja]", e);
    return { error: dichoDe(e) };
  }
}
const YA_NO = { error: "Ese correo ya no está. Actualiza la lista." };

/* ── Con los correos ──────────────────────────────────────────────────── */

export async function marcar(ids: number[], que: { leido?: boolean; destacado?: boolean; carpeta?: "entrada" | "archivo" | "papelera" | "spam" }, todo = true): Promise<Respuesta> {
  return yo(async (quien) => {
    const suyos = await mios(quien, ids);
    if (!suyos.length) return YA_NO;
    if (que.carpeta && !["entrada", "archivo", "papelera", "spam"].includes(que.carpeta)) return { error: "Esa carpeta no existe." };
    await cambiar(todo ? await conversacion(suyos) : suyos, que);
  });
}

/** A qué empresa o carpeta pertenece una conversación. */
export async function ordenar(ids: number[], d: { empresa_id?: number | null; carpeta_id?: number | null }): Promise<Respuesta> {
  return yo(async (quien) => {
    const suyos = await conversacion(await mios(quien, ids));
    if (!suyos.length) return YA_NO;
    const db = await baseBandeja();
    for (const c of ["empresa_id", "carpeta_id"] as const) if (d[c] !== undefined) await db.run(`UPDATE cartas SET ${c} = ? WHERE id IN (${suyos.join(",")})`, [d[c]]);
  });
}

export async function confiar(correo: string): Promise<Respuesta> {
  return yo(async () => void (await (await baseBandeja()).run("INSERT OR IGNORE INTO confiados (correo) VALUES (?)", [correo.toLowerCase().slice(0, 200)])));
}

export async function responderInvitacion(id: number, d: { entra: boolean; siempre?: boolean; dia?: string; hora?: string }): Promise<Respuesta> {
  return yo(async (quien) => {
    if (!puedeAcceder(quien.rol, "/admin/meetings")) return { error: SIN_PERMISO };
    if (!(await mios(quien, [id])).length) return YA_NO;
    const db = await baseBandeja();
    const m = await db.get("SELECT reunion, empresa_id, de FROM cartas WHERE id = ?", [id]);
    const r = leerJson<ReunionDelCorreo | null>(m.reunion, null);
    if (!r) return { error: "Este correo no trae una reunión." };
    if (!d.entra) return void (await db.run("UPDATE cartas SET reunion = ? WHERE id = ?", [JSON.stringify({ ...r, estado: "no" }), id]));
    const cita = { ...r, dia: r.dia || (d.dia ?? ""), hora: r.hora || (d.hora ?? "") };
    if (!esDia(cita.dia) || !/^\d{2}:\d{2}$/.test(cita.hora)) return { error: "Falta la fecha o la hora de la reunión." };
    if (cita.dia < hoy()) return { error: "Esa reunión ya pasó." };
    const hecho = await citarAsistente(id, cita, `Invitación que llegó por correo de ${m.de}.`);
    if (hecho.error) return hecho;
    if (d.siempre && m.empresa_id) await ponerAjustes({ asisteSiempre: [...new Set([...(await ajustesBandeja()).asisteSiempre, m.empresa_id])] });
    revalidatePath("/admin", "layout");
  });
}

/* ── Escribir ─────────────────────────────────────────────────────────── */

export async function guardarBorrador(id: number | null, d: envio.DatosSalida): Promise<Respuesta> {
  return yo(async (quien) => {
    if (!(await puedeBuzon(quien, d.buzon_id))) return { error: SIN_PERMISO };
    if (id && !(await salidaMia(quien, id))) return YA_NO;
    if (d.mensaje_id && !(await mios(quien, [d.mensaje_id])).length) return YA_NO;
    return envio.guardarBorrador(id, { ...d, origen: undefined }, quien.usuario);
  });
}
async function salidaMia(quien: Persona, id: number) {
  const s = await envio.leerSalida(id);
  return s && (await puedeBuzon(quien, s.buzon_id)) ? s : null;
}
export async function enviarCorreo(id: number, cuando: string): Promise<Respuesta> {
  return yo(async (quien) => {
    if (!(await salidaMia(quien, id))) return YA_NO;
    const sale = cuando ? aUniversal(cuando) : null;
    if (cuando && !sale) return { error: "Esa fecha no es válida." };
    const r = await envio.enviar(id, sale ? new Date(`${sale.replace(" ", "T")}Z`) : null);
    if (!r.error && cuando) revalidatePath("/admin", "layout");
    return r;
  });
}
export async function detenerCorreo(id: number): Promise<Respuesta> {
  return yo(async (quien) => ((await salidaMia(quien, id)) ? envio.detener(id) : YA_NO));
}
export async function borrarBorrador(id: number): Promise<Respuesta> {
  return yo(async (quien) => {
    if (!(await salidaMia(quien, id))) return YA_NO;
    await (await baseBandeja()).run("DELETE FROM salidas WHERE id = ? AND estado IN ('borrador', 'error')", [id]);
  });
}
export async function leerBorrador(id: number) {
  const quien = await conPermiso("/admin/bandeja");
  return quien ? salidaMia(quien, id) : null;
}

/* ── Ajustes ──────────────────────────────────────────────────────────── */

const texto = (v: unknown, largo = 200) => String(v ?? "").trim().slice(0, largo);

export async function conectarBuzon(d: { cliente: string; secreto: string; codigo: string }): Promise<Respuesta & { direccion?: string }> {
  let direccion: string | undefined;
  const r = await yo(async (quien) => {
    if (!d.cliente?.trim() || !d.secreto?.trim() || !d.codigo?.trim()) return { error: "Faltan datos: son tres." };
    const b = await conectar(d.cliente.trim(), d.secreto.trim(), d.codigo.trim());
    direccion = b.direccion;
    await auditar({ usuario: quien.usuario, rol: quien.rol, vertical: currentVertical(), accion: "buzon_conectado", detalle: b.direccion });
    void copiar(b.id, true);
    revalidatePath("/admin/bandeja", "layout");
    return { id: b.id };
  }, true);
  return { ...r, direccion };
}

export async function quitarBuzon(id: number): Promise<Respuesta> {
  return yo(async (quien) => {
    const db = await baseBandeja();
    const b = await db.get("SELECT direccion FROM buzones WHERE id = ?", [id]);
    if (!b) return YA_NO;
    // Lo que solo vive aquí se perdería al borrar la copia.
    const { n } = await db.get("SELECT COUNT(*) n FROM cartas WHERE buzon_id = ? AND guardado_en IS NOT NULL", [id]);
    if (n) return { error: `Hay ${n} correos de este buzón que ya solo están en el servidor. No se puede quitar sin perderlos.` };
    await db.run("DELETE FROM buzones WHERE id = ?", [id]);
    olvidar(id);
    await auditar({ usuario: quien.usuario, rol: quien.rol, vertical: currentVertical(), accion: "buzon_quitado", detalle: b.direccion });
    revalidatePath("/admin/bandeja", "layout");
  }, true);
}

export async function guardarCuenta(id: number, d: { nombre?: string; firma_id?: number | null; tono?: string; foto?: string }): Promise<Respuesta> {
  return yo(async (quien) => {
    if (!(await puedeBuzon(quien, id))) return { error: SIN_PERMISO };
    const db = await baseBandeja();
    const b = await db.get("SELECT * FROM buzones WHERE id = ?", [id]);
    if (d.nombre !== undefined && texto(d.nombre, 80) !== b.nombre) {
      const nombre = texto(d.nombre, 80).replace(/["<>]/g, "");
      if (nombre) await zoho(b, "", { metodo: "PUT", datos: { mode: "updateDisplayName", displayName: nombre } });
      await db.run("UPDATE buzones SET nombre = ? WHERE id = ?", [nombre, id]);
    }
    if (d.firma_id !== undefined) await db.run("UPDATE buzones SET firma_id = ? WHERE id = ?", [d.firma_id, id]);
    if (d.tono && d.tono in TONOS) await db.run("UPDATE buzones SET tono = ? WHERE id = ?", [d.tono, id]);
    if (d.foto !== undefined && (d.foto === "" || d.foto.startsWith("/api/uploads/"))) await db.run("UPDATE buzones SET foto = ? WHERE id = ?", [d.foto, id]);
    revalidatePath("/admin/bandeja", "layout");
  });
}
export async function subirFoto(f: FormData): Promise<Respuesta & { url?: string }> {
  let url: string | undefined;
  const r = await yo(async (quien) => {
    if (!(await misBuzones(quien)).length) return { error: SIN_PERMISO };
    const archivo = f.get("foto");
    if (!(archivo instanceof File) || !archivo.size || archivo.size > 12 * 1024 * 1024) return { error: "Elige una foto de menos de 12 MB." };
    try {
      url = await guardarFoto(archivo, "news", 480);
    } catch (e) {
      return { error: e instanceof Error ? e.message : "No se pudo abrir la foto." };
    }
  });
  return { ...r, url };
}

/** La respuesta automática la envía Zoho: funciona aunque el servidor esté apagado. */
export async function ponerAusente(id: number, a: Ausente | null): Promise<Respuesta> {
  return yo(async (quien) => {
    if (!(await puedeBuzon(quien, id))) return { error: SIN_PERMISO };
    const db = await baseBandeja();
    const b = await db.get("SELECT * FROM buzones WHERE id = ?", [id]);
    if (a) {
      if (!esDia(a.desde) || !esDia(a.hasta) || a.hasta < a.desde) return { error: "Revisa las fechas." };
      if (!texto(a.texto, 4000)) return { error: "Escribe qué se responde." };
      const fecha = (dia: string, hora: string) => `${dia.slice(5, 7)}/${dia.slice(8, 10)}/${dia.slice(0, 4)} ${hora}`;
      const ya = leerJson<Ausente | null>(b.ausente, null);
      if (ya) await zoho(b, "", { metodo: "PUT", datos: { mode: "deleteVacationReply" } }).catch(() => {});
      await zoho(b, "", { metodo: "PUT", datos: { mode: "addVacationReply", vacationResponse: { subject: texto(a.asunto) || "Respuesta automática", content: texto(a.texto, 4000), fromDate: fecha(a.desde, "00:00:00"), toDate: fecha(a.hasta, "23:59:00"), sendingInt: 1, sendToInt: 0, forAllAccts: true } } });
    } else await zoho(b, "", { metodo: "PUT", datos: { mode: "deleteVacationReply" } });
    await db.run("UPDATE buzones SET ausente = ? WHERE id = ?", [a && JSON.stringify(a), id]);
    revalidatePath("/admin/bandeja", "layout");
  });
}

export async function guardarFirma(id: number | null, nombre: string, d: DatosFirma): Promise<Respuesta> {
  return yo(async () => {
    if (!texto(nombre)) return { error: "Ponle un nombre a la firma, para reconocerla." };
    if (!texto(d.nombre) && !texto(d.html, 20_000)) return { error: "Escribe el nombre que sale en la firma." };
    const datos = JSON.stringify(Object.fromEntries(Object.keys(FIRMA_VACIA).map((c) => [c, texto(d[c as keyof DatosFirma], c === "html" ? 20_000 : 300)])));
    const db = await baseBandeja();
    if (id) await db.run("UPDATE firmas SET nombre = ?, datos = ? WHERE id = ?", [texto(nombre, 80), datos, id]);
    else id = (await db.run("INSERT INTO firmas (nombre, datos) VALUES (?, ?)", [texto(nombre, 80), datos])).lastID!;
    revalidatePath("/admin/bandeja", "layout");
    return { id };
  });
}
export async function guardarRespuesta(id: number | null, d: { nombre: string; asunto: string; cuerpo: string }): Promise<Respuesta> {
  return yo(async () => {
    if (!texto(d.nombre) || !d.cuerpo.replace(/<[^>]*>/g, "").trim()) return { error: "Faltan el nombre o el texto." };
    const db = await baseBandeja();
    const v = [texto(d.nombre, 80), texto(d.asunto, 300), d.cuerpo.slice(0, 40_000)];
    if (id) await db.run("UPDATE respuestas SET nombre = ?, asunto = ?, cuerpo = ? WHERE id = ?", [...v, id]);
    else await db.run("INSERT INTO respuestas (nombre, asunto, cuerpo) VALUES (?, ?, ?)", v);
    revalidatePath("/admin/bandeja", "layout");
  });
}
export async function guardarCarpeta(id: number | null, nombre: string, tono: string): Promise<Respuesta> {
  return yo(async () => {
    if (!texto(nombre)) return { error: "Escribe el nombre de la carpeta." };
    const db = await baseBandeja();
    if (await db.get("SELECT 1 FROM carpetas WHERE nombre = ? AND id != ?", [texto(nombre, 60), id ?? 0])) return { error: "Ya hay una carpeta con ese nombre." };
    const color = tono in TONOS ? tono : "azul";
    if (id) await db.run("UPDATE carpetas SET nombre = ?, tono = ? WHERE id = ?", [texto(nombre, 60), color, id]);
    else id = (await db.run("INSERT INTO carpetas (nombre, tono) VALUES (?, ?)", [texto(nombre, 60), color])).lastID!;
    revalidatePath("/admin/bandeja", "layout");
    return { id };
  });
}
export async function guardarRegla(id: number | null, d: Pick<Regla, "campo" | "valor" | "hacer"> & { activa?: boolean; aplicar?: boolean }): Promise<Respuesta> {
  return yo(async () => {
    if (!["de", "para", "asunto"].includes(d.campo) || texto(d.valor).length < 2) return { error: "Escribe qué debe tener el correo." };
    if (!Object.values(d.hacer).some(Boolean)) return { error: "Elige qué se hace con esos correos." };
    const db = await baseBandeja();
    const v = [d.campo, texto(d.valor), JSON.stringify(d.hacer), d.activa === false ? 0 : 1];
    if (id) await db.run("UPDATE reglas SET campo = ?, valor = ?, hacer = ?, activa = ? WHERE id = ?", [...v, id]);
    else await db.run("INSERT INTO reglas (campo, valor, hacer, activa) VALUES (?, ?, ?, ?)", v);
    // Con lo que ya llegó solo se ordena: marcar o archivar de golpe correos viejos sorprendería.
    if (d.aplicar) {
      const col = { de: "de || ' ' || de_nombre", para: "para || ' ' || cc", asunto: "asunto" }[d.campo];
      for (const m of await db.all(`SELECT id FROM cartas WHERE lower(${col}) LIKE ? ESCAPE '\\' LIMIT 5000`, [`%${texto(d.valor).toLowerCase().replace(/[\\%_]/g, "\\$&")}%`])) await aplicarReglas(m.id, true);
    }
    revalidatePath("/admin/bandeja", "layout");
  });
}
export async function borrarHerramienta(tabla: "firmas" | "respuestas" | "carpetas" | "reglas", id: number): Promise<Respuesta> {
  return yo(async () => {
    if (!["firmas", "respuestas", "carpetas", "reglas"].includes(tabla)) return YA_NO;
    const db = await baseBandeja();
    await db.run(`DELETE FROM ${tabla} WHERE id = ?`, [id]);
    if (tabla === "firmas") await db.run("UPDATE buzones SET firma_id = NULL WHERE firma_id = ?", [id]);
    if (tabla === "carpetas") {
      await db.run("UPDATE cartas SET carpeta_id = NULL WHERE carpeta_id = ?", [id]);
      await db.run("DELETE FROM reglas WHERE json_extract(hacer, '$.carpeta_id') = ?", [id]);
    }
    revalidatePath("/admin/bandeja", "layout");
  });
}

async function ponerAjustes(d: Partial<Ajustes>) {
  const a = { ...(await ajustesBandeja()), ...d };
  const entre = (n: unknown, min: number, max: number, siNo: number) => (Number.isFinite(Number(n)) ? Math.max(min, Math.min(max, Math.round(Number(n)))) : siNo);
  const limpio: Ajustes = {
    deshacer: entre(a.deshacer, 0, 60, AJUSTES.deshacer),
    densidad: a.densidad === "compacta" ? "compacta" : "amplia",
    imagenes: a.imagenes === "siempre" ? "siempre" : "preguntar",
    letra: entre(a.letra, 13, 22, AJUSTES.letra),
    diseno: a.diseno in DISENOS ? a.diseno : "sencillo",
    archivarDesde: entre(a.archivarDesde, 40, 90, AJUSTES.archivarDesde),
    archivarHasta: 0,
    asisteSiempre: a.asisteSiempre.map(Number).filter(Number.isInteger),
  };
  limpio.archivarHasta = entre(a.archivarHasta, 20, limpio.archivarDesde - 5, limpio.archivarDesde - 10);
  await (await baseBandeja()).run("UPDATE ajustes SET datos = ? WHERE id = 1", [JSON.stringify(limpio)]);
}
export async function guardarAjustes(d: Partial<Ajustes>): Promise<Respuesta> {
  return yo(async () => {
    await ponerAjustes(d);
    revalidatePath("/admin/bandeja", "layout");
  });
}

export async function ponerAcceso(buzon: number, usuario: string, si: boolean): Promise<Respuesta> {
  return yo(async (quien) => {
    const db = await baseBandeja();
    if (si) await db.run("INSERT OR IGNORE INTO buzon_accesos (buzon_id, usuario) VALUES (?, ?)", [buzon, usuario]);
    else await db.run("DELETE FROM buzon_accesos WHERE buzon_id = ? AND usuario = ?", [buzon, usuario]);
    await auditar({ usuario: quien.usuario, rol: quien.rol, vertical: currentVertical(), accion: si ? "buzon_acceso_dado" : "buzon_acceso_quitado", detalle: `${usuario} · ${(await db.get("SELECT direccion FROM buzones WHERE id = ?", [buzon]))?.direccion}` });
    revalidatePath("/admin/bandeja", "layout");
  }, true);
}

/** Después de crear una empresa desde un correo: que sus correos queden con ella ya, sin esperar la próxima vuelta. */
export async function reclasificar(): Promise<Respuesta> {
  return yo(async () => void (await clasificar()));
}
