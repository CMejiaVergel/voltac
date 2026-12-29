import { resolve } from "node:path";
import nodemailer, { type Transporter } from "nodemailer";
import { CONTACT } from "@/content/services";
import { ajustes, baseCorreos, correoDe, descifrar, enSqlite, enlaceBaja, enlaceClic, enlaceDocumento, firmar, leerJson, type FilaAjustes } from "./base";
import { pintar, type Destino } from "./pintar";
import { RECURSOS, esRecurso } from "./recursos";
import { RESEND, usuarioDe, type Correo } from "./tipos";

/**
 * El que envía.
 *
 * Cada tanto mira qué hay pendiente y manda unos pocos. Así una campaña de mil correos no tumba el
 * buzón ni parece correo basura, y si el servidor se reinicia a la mitad, sigue donde iba: lo que
 * falta está en la base, no en la memoria.
 *
 * Primero salen los documentos que alguien pidió, que están esperando; después las campañas.
 */
const CADA = 20_000;
const POR_TANDA = 5;
const PAUSA = 1_200;
/** Tope de intentos, y cuánto se espera antes de cada uno. */
const ESPERAS = [2, 10, 60, 240];
/** De cada cien del día, los que se guardan para los documentos: una campaña grande no los deja sin salir. */
const RESERVA = 0.1;

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Un servidor de correo de prueba en el mismo equipo no tiene certificado. */
const local = (servidor: string) => servidor === "127.0.0.1" && process.env.CORREOS_DE_PRUEBA === "1";

export function transporte(a: Pick<FilaAjustes, "servidor" | "puerto" | "correo">, clave: string): Transporter {
  return nodemailer.createTransport({
    host: a.servidor,
    port: a.puerto,
    secure: a.puerto === 465,
    requireTLS: !local(a.servidor) && a.puerto !== 465,
    auth: { user: usuarioDe(a.servidor, a.correo), pass: clave },
    connectionTimeout: 12_000,
    greetingTimeout: 12_000,
    socketTimeout: 30_000,
    // Los correos los arma el panel: no hace falta que la librería abra archivos ni direcciones por su cuenta.
    disableUrlAccess: true,
  });
}

interface Falla {
  code?: string;
  command?: string;
  responseCode?: number;
  response?: string;
  message?: string;
}

/** Qué pasó, en palabras, y qué se hace con ese correo. */
export function entender(e: unknown): { clase: "clave" | "rebote" | "limite" | "luego" | "no"; dice: string } {
  const f = (e ?? {}) as Falla;
  const r = `${f.response ?? ""} ${f.message ?? ""}`;
  const n = f.responseCode ?? 0;
  if (f.code === "EAUTH" || n === 535) return { clase: "clave", dice: "El servicio de correo no aceptó la clave. Vuelve a escribirla en Ajustes." };
  // Con el dominio sin verificar fallarían todos: mejor parar que gastar la lista.
  if (/domain.{0,80}not verified|not verified.{0,80}domain/i.test(r)) return { clase: "clave", dice: "Resend todavía no tiene verificado el dominio de ese remitente. Revisa los registros del dominio y vuelve a conectar." };
  if (/(rate|sending|daily|hourly|quota).{0,40}(limit|exceed)|limit.{0,20}exceed|too many (messages|emails|requests)|exceeded.{0,40}quota|quota_exceeded|4\.7\.[01]|5\.4\.5/i.test(r) && !/mailbox full|5\.2\.2/i.test(r))
    return { clase: "limite", dice: "El servicio de correo llegó a su tope de envíos. Sigue solo dentro de una hora." };
  if (n >= 500 && /5\.1\.\d|unknown user|user unknown|no such (user|mailbox|recipient)|does ?n[o']t exist|not found|invalid (recipient|mailbox)|recipient.{0,20}rejected/i.test(r)) return { clase: "rebote", dice: "Esa dirección no existe." };
  if (n >= 500) return { clase: "no", dice: `El correo de destino no lo aceptó: ${(f.response ?? "").replace(/\s+/g, " ").slice(0, 160)}` };
  if (n >= 400) return { clase: "luego", dice: "El correo de destino pidió esperar. Se intenta de nuevo solo." };
  if (f.code === "EDNS" || f.code === "ENOTFOUND") return { clase: "luego", dice: "No se encontró el servidor de correo. Revisa cómo está escrito." };
  if (f.code === "ETLS" || /certificate|ssl/i.test(r)) return { clase: "luego", dice: "El servidor de correo no ofreció una conexión segura." };
  if (["ETIMEDOUT", "ECONNECTION", "ESOCKET", "ECONNREFUSED", "ECONNRESET"].includes(f.code ?? "")) return { clase: "luego", dice: "No se pudo conectar con el servidor de correo." };
  return { clase: "luego", dice: (f.message || "No se pudo enviar.").replace(/\s+/g, " ").slice(0, 200) };
}

/** Un mensaje listo para entregar, con lo que piden Gmail y Yahoo para no mandarlo a correo no deseado. */
export function mensaje(a: FilaAjustes, para: string, c: Correo, d: Destino, extra: { contacto?: number; envio?: number; adjunto?: { nombre: string; archivo: string } } = {}) {
  const { asunto, html, texto } = pintar(c, d);
  return {
    from: { name: a.remitente || "Voltac", address: a.correo },
    // Como dirección y no como texto: así un valor raro no se lee como dos destinatarios.
    to: { name: "", address: para },
    replyTo: a.responder || undefined,
    subject: asunto,
    html,
    text: texto,
    attachments: extra.adjunto ? [{ filename: extra.adjunto.nombre, path: resolve(/* turbopackIgnore: true */ process.cwd(), extra.adjunto.archivo), contentType: "application/pdf" }] : undefined,
    headers: {
      ...(extra.contacto && {
        "List-Unsubscribe": `<${CONTACT.site}/api/correos/baja?c=${extra.contacto}&f=${firmar("baja", extra.contacto)}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      }),
      // Si el mismo envío se le entrega dos veces a Resend, lo manda una sola.
      ...(extra.envio && a.servidor === RESEND && { "Resend-Idempotency-Key": `voltac-envio-${extra.envio}` }),
    },
  };
}

/** El correo que entrega un documento: el botón que lleva a su artículo pasa a descargar el PDF de esa persona. */
export function conDescarga(c: Correo, enlace: string): Correo {
  const n = c.bloques.findIndex((b) => b.tipo === "boton");
  const boton = { tipo: "boton" as const, texto: "Descargar el PDF", url: enlace };
  if (n < 0) return { ...c, bloques: [...c.bloques, boton] };
  return { ...c, bloques: c.bloques.map((b, i) => (i === n ? { ...b, url: enlace } : b)) };
}

export const enviadosHoy = async () => (await (await baseCorreos()).get("SELECT COUNT(*) n FROM correo_envios WHERE enviado_en > datetime('now', '-1 day')"))!.n as number;

/** Las campañas a las que ya les llegó la hora se reparten en un renglón por persona. */
async function repartir() {
  const db = await baseCorreos();
  for (const c of await db.all("SELECT id, etiquetas FROM correo_campanas WHERE estado = 'programada' AND sale_en <= datetime('now')")) {
    const etiquetas = leerJson<string[]>(c.etiquetas, []);
    // Primero las personas y después el estado: si se corta en medio, la siguiente pasada lo repite sin duplicar a nadie.
    await db.run(
      `INSERT OR IGNORE INTO correo_envios (contacto_id, campana_id)
       SELECT id, ? FROM correo_contactos WHERE estado = 'activo'${etiquetas.length ? ` AND EXISTS (SELECT 1 FROM json_each(correo_contactos.etiquetas) WHERE value IN (${etiquetas.map(() => "?").join()}))` : ""}`,
      [c.id, ...etiquetas],
    );
    await db.run("UPDATE correo_campanas SET estado = 'enviando' WHERE id = ? AND estado = 'programada'", [c.id]);
  }
}

async function cerrarTerminadas() {
  await (await baseCorreos()).run(
    `UPDATE correo_campanas SET estado = 'enviada', terminada_en = datetime('now')
     WHERE estado = 'enviando' AND NOT EXISTS (SELECT 1 FROM correo_envios e WHERE e.campana_id = correo_campanas.id AND e.estado IN ('pendiente','enviando'))`,
  );
}

const PENDIENTES = `
  SELECT e.id, e.intentos, e.recurso, e.campana_id, k.id contacto, k.email, k.nombre, k.estado estado_contacto, c.correo, c.estado estado_campana
  FROM correo_envios e
  LEFT JOIN correo_contactos k ON k.id = e.contacto_id
  LEFT JOIN correo_campanas c ON c.id = e.campana_id
  WHERE e.estado = 'pendiente' AND e.proximo_en <= datetime('now')
    AND (e.campana_id IS NULL OR c.estado = 'enviando')`;

/** Una pasada. Devuelve cuántos salieron. */
async function pasada(): Promise<number> {
  const db = await baseCorreos();
  const a = await ajustes();
  if (!a.conectado || (a.espera_hasta && a.espera_hasta > enSqlite(new Date()))) return 0;
  await repartir();

  const quedan = a.por_dia - (await enviadosHoy());
  const documentos = await db.all(`${PENDIENTES} AND e.campana_id IS NULL ORDER BY e.id LIMIT ?`, [Math.max(0, Math.min(POR_TANDA, quedan))]);
  const libres = Math.min(POR_TANDA - documentos.length, quedan - documentos.length - Math.ceil(a.por_dia * RESERVA));
  const deCampana = await db.all(`${PENDIENTES} AND e.campana_id IS NOT NULL ORDER BY e.campana_id, e.id LIMIT ?`, [Math.max(0, libres)]);
  const tanda = [...documentos, ...deCampana];
  if (!tanda.length) {
    await cerrarTerminadas();
    return 0;
  }

  const clave = descifrar(a.clave);
  if (clave === null) {
    await db.run("UPDATE correo_ajustes SET conectado = 0, problema = 'No se pudo leer la contraseña guardada. Vuelve a escribirla.' WHERE id = 1");
    return 0;
  }
  const t = transporte(a, clave);
  let salieron = 0;
  try {
    for (const e of tanda) {
      // Entre que se armó la tanda y este correo, la persona pudo darse de baja o la campaña, pausarse.
      const ahora = await db.get("SELECT k.estado, c.estado campana FROM correo_envios e LEFT JOIN correo_contactos k ON k.id = e.contacto_id LEFT JOIN correo_campanas c ON c.id = e.campana_id WHERE e.id = ?", [e.id]);
      if (e.campana_id && ahora?.campana !== "enviando") continue;
      if (!e.email || (e.campana_id && ahora?.estado !== "activo")) {
        await db.run("UPDATE correo_envios SET estado = 'omitido' WHERE id = ?", [e.id]);
        continue;
      }
      // Se marca antes de enviar: si el servidor se apaga justo aquí, es mejor que falte un correo a que llegue dos veces.
      if (!(await db.run("UPDATE correo_envios SET estado = 'enviando', intentos = intentos + 1 WHERE id = ? AND estado = 'pendiente'", [e.id])).changes) continue;
      try {
        await t.sendMail(await armar(a, e));
        await db.run("UPDATE correo_envios SET estado = 'enviado', enviado_en = datetime('now'), error = NULL WHERE id = ?", [e.id]);
        if (a.problema) await db.run("UPDATE correo_ajustes SET problema = '' WHERE id = 1");
        // Pidió el documento desde una dirección que antes rebotaba, y esta vez llegó.
        if (e.estado_contacto === "rebotado") await db.run("UPDATE correo_contactos SET estado = 'activo' WHERE id = ? AND estado = 'rebotado'", [e.contacto]);
        salieron++;
      } catch (falla) {
        const { clase, dice } = entender(falla);
        console.error("[correos]", clase, (falla as Falla)?.code ?? "", (falla as Falla)?.responseCode ?? "");
        if (clase === "clave" || clase === "limite") {
          // No es culpa de este correo: vuelve a la fila sin gastar un intento, y se deja de insistir.
          await db.run("UPDATE correo_envios SET estado = 'pendiente', intentos = intentos - 1 WHERE id = ?", [e.id]);
          await db.run("UPDATE correo_ajustes SET problema = ?, conectado = ?, espera_hasta = ? WHERE id = 1", [dice, clase === "clave" ? 0 : 1, clase === "limite" ? enSqlite(new Date(Date.now() + 36e5)) : null]);
          break;
        }
        const minutos = clase === "luego" ? ESPERAS[e.intentos] : undefined;
        await db.run("UPDATE correo_envios SET estado = ?, error = ?, proximo_en = datetime('now', ?) WHERE id = ?", [minutos ? "pendiente" : "fallido", dice, `+${minutos ?? 0} minutes`, e.id]);
        if (clase === "rebote") await db.run("UPDATE correo_contactos SET estado = 'rebotado' WHERE id = ? AND estado = 'activo'", [e.contacto]);
        if (clase === "luego" && !(falla as Falla)?.responseCode) {
          await db.run("UPDATE correo_ajustes SET problema = ? WHERE id = 1", [dice]);
          break;
        }
      }
      await espera(PAUSA);
    }
  } finally {
    t.close();
  }
  await cerrarTerminadas();
  return salieron;
}

/* eslint-disable-next-line @typescript-eslint/no-explicit-any */
async function armar(a: FilaAjustes, e: Record<string, any>) {
  if (esRecurso(e.recurso)) {
    const r = RECURSOS[e.recurso];
    const p = await (await baseCorreos()).get("SELECT correo FROM correo_plantillas WHERE recurso = ?", [e.recurso]);
    if (!p) throw new Error("No está la plantilla que entrega ese documento.");
    return mensaje(
      a,
      e.email,
      conDescarga(correoDe(p.correo), CONTACT.site + enlaceDocumento(e.id)),
      { nombre: e.nombre, baja: enlaceBaja(e.contacto), motivo: `Le escribimos porque pidió este documento en ${CONTACT.site.replace("https://", "")}.` },
      { contacto: e.contacto, envio: e.id, adjunto: { nombre: r.descarga, archivo: r.archivo } },
    );
  }
  return mensaje(
    a,
    e.email,
    correoDe(e.correo),
    { nombre: e.nombre, baja: enlaceBaja(e.contacto), motivo: "Le escribimos porque nos autorizó a enviarle novedades.", enlace: (_url, n) => enlaceClic(e.id, n) },
    { contacto: e.contacto, envio: e.id },
  );
}

/* En `globalThis`: Next carga este archivo por separado en el arranque y en cada ruta, y el que envía debe ser uno solo. */
const uno = globalThis as typeof globalThis & { __correos?: { ocupado: boolean; otra: boolean; reloj?: NodeJS.Timeout } };
const estado = (uno.__correos ??= { ocupado: false, otra: false });

/** Envía lo que haya pendiente. Si ya se está enviando, da otra vuelta al terminar. */
export async function enviarPendientes(): Promise<void> {
  if (estado.ocupado) {
    estado.otra = true;
    return;
  }
  estado.ocupado = true;
  try {
    do {
      estado.otra = false;
      await pasada();
    } while (estado.otra);
  } catch (e) {
    console.error("[correos]", e);
  } finally {
    estado.ocupado = false;
  }
}

/** Se llama una vez, cuando arranca el servidor. */
export async function encender(): Promise<void> {
  if (estado.reloj) return;
  estado.reloj = setInterval(() => void enviarPendientes(), CADA);
  estado.reloj.unref();
  // Los que estaban saliendo cuando se apagó. Un documento se repite sin problema; de una campaña no se sabe si llegó.
  const db = await baseCorreos();
  await db.run("UPDATE correo_envios SET estado = 'pendiente' WHERE estado = 'enviando' AND campana_id IS NULL");
  await db.run("UPDATE correo_envios SET estado = 'fallido', error = 'El servidor se reinició mientras salía. Puede que sí haya llegado.' WHERE estado = 'enviando'");
}
