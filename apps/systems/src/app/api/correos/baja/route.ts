import { NextResponse } from "next/server";
import { CONTACT } from "@/content/services";
import { baseCorreos, firmaValida } from "@/lib/correos/base";

/** La baja de un toque que ofrecen Gmail y Yahoo al lado del remitente, y la del botón de la página. */
export async function POST(req: Request) {
  const q = new URL(req.url).searchParams;
  const contacto = Number(q.get("c"));
  if (!Number.isInteger(contacto) || !firmaValida("baja", contacto, q.get("f"))) return NextResponse.json({ error: "Este enlace no sirve." }, { status: 404 });
  await (await baseCorreos()).run("UPDATE correo_contactos SET estado = 'baja', baja_en = COALESCE(baja_en, datetime('now')) WHERE id = ?", [contacto]);
  return NextResponse.json({ ok: true });
}

/** Abrir el enlace no da de baja: los antivirus de las empresas abren todos los enlaces de un correo. */
export async function GET(req: Request) {
  return NextResponse.redirect(`${CONTACT.site}/correo/baja${new URL(req.url).search}`, 302);
}
