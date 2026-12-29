import { cifrar, descifrar } from "@/lib/correos/base";
import { baseBandeja } from "./base";

/**
 * Las llamadas a Zoho.
 *
 * Su plan gratis bloquea a quien pide mucho por minuto, así que todo pasa por una fila: lo que
 * hace una persona va primero y la copia de fondo usa solo lo que sobra.
 */
const API = process.env.ZOHO_API ?? "https://mail.zoho.com/api/accounts";
const PERMISOS = process.env.ZOHO_CUENTAS ?? "https://accounts.zoho.com";
const POR_MINUTO = Number(process.env.ZOHO_POR_MINUTO) || 24;
const DE_FONDO = Math.round(POR_MINUTO * 0.55);

interface Vivo {
  llave?: string;
  vence: number;
  pidiendo?: Promise<string>;
  usos: number[];
  freno: number;
}
/* En `globalThis`: el arranque y las rutas cargan este archivo por separado, y la cuenta es una sola. */
const casa = globalThis as typeof globalThis & { __zoho?: Map<number, Vivo> };
const vivo = (id: number) => {
  casa.__zoho ??= new Map();
  let v = casa.__zoho.get(id);
  if (!v) casa.__zoho.set(id, (v = { vence: 0, usos: [], freno: 0 }));
  return v;
};
export const olvidar = (id: number) => casa.__zoho?.delete(id);

export class FalloZoho extends Error {
  constructor(mensaje: string, readonly clase: "permiso" | "freno" | "red" | "no" = "no", readonly codigo = 0) {
    super(mensaje);
  }
}
export const dichoDe = (e: unknown) => (e instanceof FalloZoho ? e.message : "Algo falló de este lado. Intenta de nuevo en un momento.");

async function turno(id: number, fondo: boolean) {
  const v = vivo(id);
  const tope = Date.now() + (fondo ? 120_000 : 25_000);
  for (;;) {
    const ahora = Date.now();
    if (ahora < v.freno) throw new FalloZoho("Zoho pidió esperar unos minutos. Se reintenta solo.", "freno");
    v.usos = v.usos.filter((t) => ahora - t < 60_000);
    if (v.usos.length < (fondo ? DE_FONDO : POR_MINUTO)) {
      v.usos.push(ahora);
      return;
    }
    if (ahora > tope) throw new FalloZoho("Zoho está recibiendo muchas consultas. Intenta en un minuto.", "freno");
    await new Promise((r) => setTimeout(r, 400));
  }
}

async function pedirLlave(datos: Record<string, string>): Promise<{ access_token: string; refresh_token?: string; expires_in?: number }> {
  let r: Response;
  try {
    r = await fetch(`${PERMISOS}/oauth/v2/token`, { method: "POST", body: new URLSearchParams(datos), signal: AbortSignal.timeout(20_000) });
  } catch {
    throw new FalloZoho("No hay conexión con Zoho.", "red");
  }
  const j = await r.json().catch(() => ({}));
  if (j.access_token) return j;
  const dice: Record<string, string> = {
    invalid_code: "Ese código venció o ya se usó. Genera otro: dura pocos minutos.",
    invalid_client: "El Client ID no coincide con ninguno de Zoho.",
    invalid_client_secret: "El Client Secret no coincide con ese Client ID.",
  };
  throw new FalloZoho(dice[j.error] ?? "Zoho no aceptó el permiso. Vuelve a conectar el buzón.", r.status >= 500 ? "red" : "permiso", r.status);
}

async function llave(id: number): Promise<string> {
  const v = vivo(id);
  if (v.llave && Date.now() < v.vence) return v.llave;
  v.pidiendo ??= (async () => {
    const b = await (await baseBandeja()).get("SELECT cliente, secreto, permiso FROM buzones WHERE id = ?", [id]);
    const [cliente, secreto, permiso] = [b?.cliente, b?.secreto, b?.permiso].map((x) => (x ? descifrar(x) : null));
    if (!cliente || !secreto || !permiso) throw new FalloZoho("Hay que volver a conectar este buzón.", "permiso");
    const t = await pedirLlave({ grant_type: "refresh_token", client_id: cliente, client_secret: secreto, refresh_token: permiso });
    v.vence = Date.now() + ((t.expires_in ?? 3600) - 300) * 1000;
    return (v.llave = t.access_token);
  })().finally(() => void (v.pidiendo = undefined));
  return v.pidiendo;
}

interface Opciones {
  metodo?: "GET" | "POST" | "PUT" | "DELETE";
  datos?: unknown;
  cuerpo?: Uint8Array;
  fondo?: boolean;
  crudo?: boolean;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export async function zoho(buzon: { id: number; cuenta: string }, ruta: string, o: Opciones = {}, otra = false): Promise<any> {
  await turno(buzon.id, !!o.fondo);
  const v = vivo(buzon.id);
  let r: Response;
  try {
    r = await fetch(`${API}/${buzon.cuenta}${ruta}`, {
      method: o.metodo ?? "GET",
      headers: {
        Authorization: `Zoho-oauthtoken ${await llave(buzon.id)}`,
        Accept: "application/json",
        ...(o.datos !== undefined && { "Content-Type": "application/json" }),
        ...(o.cuerpo && { "Content-Type": "application/octet-stream" }),
      },
      body: o.cuerpo ? (o.cuerpo as unknown as BodyInit) : o.datos !== undefined ? JSON.stringify(o.datos) : undefined,
      signal: AbortSignal.timeout(o.crudo || o.cuerpo ? 120_000 : 30_000),
    });
  } catch (e) {
    if (e instanceof FalloZoho) throw e;
    throw new FalloZoho("No hay conexión con Zoho.", "red");
  }
  if (r.status === 401 && !otra) {
    v.llave = undefined;
    return zoho(buzon, ruta, o, true);
  }
  if (o.crudo && r.ok && !/json/.test(r.headers.get("content-type") ?? "")) return Buffer.from(await r.arrayBuffer());
  // Los números de Zoho no caben en uno de JavaScript: se leen como texto o se dañan.
  const texto = await r.text();
  let j: any = {};
  try {
    j = JSON.parse(texto.replace(/([:[,]\s*)(\d{16,})(?=\s*[,}\]])/g, '$1"$2"'));
  } catch {
    if (r.ok && o.crudo) return Buffer.from(texto);
  }
  const estado = Number(j?.status?.code ?? r.status);
  if (r.ok && estado < 400) return j.data;
  const detalle = String(j?.data?.moreInfo ?? j?.data?.errorCode ?? j?.status?.description ?? "").slice(0, 160);
  if (r.status === 429 || /throttle|limit exceeded|too many/i.test(detalle)) {
    v.freno = Date.now() + 5 * 60_000;
    throw new FalloZoho("Zoho pidió esperar unos minutos. Se reintenta solo.", "freno", r.status);
  }
  if (r.status === 401) throw new FalloZoho("Zoho ya no acepta el permiso de este buzón. Vuelve a conectarlo.", "permiso", 401);
  throw new FalloZoho(r.status === 404 ? "Zoho ya no tiene ese correo." : `Zoho no lo aceptó${detalle ? `: ${detalle}` : ""}.`, r.status >= 500 ? "red" : "no", r.status);
}

export const ALCANCES = "ZohoMail.accounts.ALL,ZohoMail.messages.ALL,ZohoMail.folders.ALL";

export const remitentesDe = (c: any) => {
  const lista = ((c.sendMailDetails ?? []) as any[]).filter((d) => d.fromAddress && d.status !== false).map((d) => ({ correo: String(d.fromAddress).toLowerCase(), nombre: String(d.displayName ?? "") }));
  const propia = String(c.primaryEmailAddress ?? c.mailboxAddress ?? "").toLowerCase();
  return lista.some((d) => d.correo === propia) ? lista : [{ correo: propia, nombre: String(c.displayName ?? "") }, ...lista];
};

/** Cambia el código de un solo uso por un permiso que dura, y dice de qué buzón es. */
export async function conectar(cliente: string, secreto: string, codigo: string): Promise<{ id: number; direccion: string }> {
  const t = await pedirLlave({ grant_type: "authorization_code", client_id: cliente, client_secret: secreto, code: codigo });
  if (!t.refresh_token) throw new FalloZoho("Zoho no entregó un permiso que dure. Genera otro código y vuelve a intentar.", "permiso");
  const r = await fetch(API, { headers: { Authorization: `Zoho-oauthtoken ${t.access_token}`, Accept: "application/json" }, signal: AbortSignal.timeout(20_000) }).catch(() => null);
  const cuenta = (await r?.json().catch(() => null))?.data?.[0];
  if (!r?.ok || !cuenta?.accountId) throw new FalloZoho("El permiso sirve, pero no deja leer la cuenta. Revisa que copiaste los tres alcances.", "permiso");
  const direccion = String(cuenta.primaryEmailAddress ?? cuenta.mailboxAddress).toLowerCase();
  const db = await baseBandeja();
  await db.run(
    `INSERT INTO buzones (direccion, nombre, cuenta, cliente, secreto, permiso, remitentes, usado, cupo) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(direccion) DO UPDATE SET cuenta = excluded.cuenta, cliente = excluded.cliente, secreto = excluded.secreto, permiso = excluded.permiso, remitentes = excluded.remitentes, problema = ''`,
    [direccion, cuenta.displayName ?? "", String(cuenta.accountId), cifrar(cliente), cifrar(secreto), cifrar(t.refresh_token), JSON.stringify(remitentesDe(cuenta)), Number(cuenta.usedStorage) || 0, Number(cuenta.allowedStorage) || 0],
  );
  const { id } = await db.get("SELECT id FROM buzones WHERE direccion = ?", [direccion]);
  olvidar(id);
  const v = vivo(id);
  v.llave = t.access_token;
  v.vence = Date.now() + 50 * 60_000;
  return { id, direccion };
}
