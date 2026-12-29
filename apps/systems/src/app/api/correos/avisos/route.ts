import { createHmac } from "node:crypto";
import { NextResponse } from "next/server";
import { safeEqual } from "@voltac/core/auth";
import { ajustes, baseCorreos, descifrar } from "@/lib/correos/base";
import { limpiarCorreo } from "@/lib/correos/tipos";

/**
 * Los avisos de Resend: qué correo rebotó y quién marcó uno como no deseado.
 *
 * Resend recibe todo y entrega después, así que al enviar no se sabe. Sin estos avisos se le
 * seguiría escribiendo a direcciones que no existen, y con más de 4 % de rebotes suspende la cuenta.
 */
const VENTANA = 5 * 60;

function deResend(h: Headers, cuerpo: string, secreto: string): boolean {
  const id = h.get("svix-id");
  const hora = h.get("svix-timestamp");
  if (!id || !hora || !(Math.abs(Date.now() / 1000 - Number(hora)) < VENTANA)) return false;
  const debe = createHmac("sha256", Buffer.from(secreto.replace(/^whsec_/, ""), "base64")).update(`${id}.${hora}.${cuerpo}`).digest("base64");
  return (h.get("svix-signature") ?? "").split(" ").some((f) => f.startsWith("v1,") && safeEqual(f.slice(3), debe));
}

interface Aviso {
  type?: string;
  data?: { to?: string[]; bounce?: { type?: string; message?: string } };
}

export async function POST(req: Request) {
  const { avisos } = await ajustes();
  const secreto = avisos && descifrar(avisos);
  if (!secreto) return NextResponse.json({ error: "Sin configurar." }, { status: 404 });
  const cuerpo = await req.text();
  if (cuerpo.length > 200_000 || !deResend(req.headers, cuerpo, secreto)) return NextResponse.json({ error: "Firma no válida." }, { status: 401 });

  const { type, data } = JSON.parse(cuerpo) as Aviso;
  const rebote = (type === "email.bounced" && !/^(temporary|transient)$/i.test(data?.bounce?.type ?? "")) || type === "email.suppressed";
  if (!rebote && type !== "email.complained") return NextResponse.json({ ok: true });

  const db = await baseCorreos();
  for (const para of data?.to ?? []) {
    const k = await db.get("SELECT id FROM correo_contactos WHERE email = ?", [limpiarCorreo(para)]);
    if (!k) continue;
    if (type === "email.complained") {
      // Marcarlo como no deseado es pedir que no le escriban más.
      await db.run("UPDATE correo_contactos SET estado = 'baja', baja_en = COALESCE(baja_en, datetime('now')) WHERE id = ?", [k.id]);
      continue;
    }
    await db.run("UPDATE correo_contactos SET estado = 'rebotado' WHERE id = ? AND estado = 'activo'", [k.id]);
    const dice = type === "email.suppressed" ? "Resend no le escribe: antes rebotó o lo marcó como no deseado." : "Esa dirección no recibió el correo.";
    await db.run("UPDATE correo_envios SET estado = 'fallido', error = ? WHERE id = (SELECT id FROM correo_envios WHERE contacto_id = ? AND estado = 'enviado' ORDER BY enviado_en DESC, id DESC LIMIT 1)", [dice, k.id]);
  }
  return NextResponse.json({ ok: true });
}
