import { NextResponse } from "next/server";
import { CONTACT } from "@/content/services";
import { baseCorreos, correoDe, firmaValida } from "@/lib/correos/base";
import { enlacesDe } from "@/lib/correos/pintar";

/** Un clic en una campaña: se cuenta y se sigue. Solo lleva a los enlaces que ese correo tenía. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const envio = Number(q.get("e"));
  let destino = "";
  if (Number.isInteger(envio) && firmaValida("clic", envio, q.get("f"))) {
    const db = await baseCorreos();
    const fila = await db.get("SELECT c.correo FROM correo_envios e JOIN correo_campanas c ON c.id = e.campana_id WHERE e.id = ?", [envio]);
    destino = (fila && enlacesDe(correoDe(fila.correo))[Number(q.get("n"))]) || "";
    if (destino) await db.run("UPDATE correo_envios SET clic_en = COALESCE(clic_en, datetime('now')) WHERE id = ?", [envio]);
  }
  return NextResponse.redirect(destino || CONTACT.site, { status: 302, headers: { "X-Robots-Tag": "noindex", "Cache-Control": "no-store" } });
}
