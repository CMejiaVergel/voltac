import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { NextResponse } from "next/server";
import { baseCorreos, firmaValida } from "@/lib/correos/base";
import { RECURSOS, esRecurso } from "@/lib/correos/recursos";

/** Entrega el documento a quien llega con el enlace de su correo. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const envio = Number(q.get("e"));
  if (!Number.isInteger(envio) || !firmaValida("documento", envio, q.get("f"))) return new NextResponse("Este enlace no sirve. Pida el documento de nuevo en voltac.com.co/blog.", { status: 404 });
  const db = await baseCorreos();
  const fila = await db.get("SELECT recurso FROM correo_envios WHERE id = ?", [envio]);
  const recurso: unknown = fila?.recurso;
  if (!esRecurso(recurso)) return new NextResponse("Ese documento ya no está.", { status: 404 });
  await db.run("UPDATE correo_envios SET clic_en = COALESCE(clic_en, datetime('now')) WHERE id = ?", [envio]);
  const r = RECURSOS[recurso];
  return new NextResponse(new Uint8Array(await readFile(resolve(/* turbopackIgnore: true */ process.cwd(), r.archivo))), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${r.descarga}"`, "X-Robots-Tag": "noindex", "Cache-Control": "private, no-store" },
  });
}
