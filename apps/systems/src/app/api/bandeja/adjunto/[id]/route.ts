import { readFile } from "node:fs/promises";
import { conPermiso } from "@voltac/core/permiso";
import { baseBandeja } from "@/lib/bandeja/base";
import { traerArchivo } from "@/lib/bandeja/copiar";
import { mios } from "@/lib/bandeja/mensajes";
import { dichoDe } from "@/lib/bandeja/zoho";

/** Lo que el navegador puede mostrar sin riesgo. Lo demás se descarga: un HTML o un SVG de un desconocido correría con la sesión del panel. */
const VISIBLES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", pdf: "application/pdf" };

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const quien = await conPermiso("/admin/bandeja");
  if (!quien) return new Response("No tienes permiso para esto.", { status: 403 });
  const id = Number((await params).id);
  const a = await (await baseBandeja()).get("SELECT mensaje_id FROM adjuntos WHERE id = ?", [id]);
  if (!a || !(await mios(quien, [a.mensaje_id])).length) return new Response("Ese archivo ya no está.", { status: 404 });
  try {
    const { ruta, nombre } = await traerArchivo(id);
    const tipo = VISIBLES[nombre.split(".").at(-1)!.toLowerCase()];
    const mostrar = tipo && new URL(req.url).searchParams.has("ver");
    return new Response(new Uint8Array(await readFile(ruta)), {
      headers: {
        "Content-Type": tipo ?? "application/octet-stream",
        "Content-Disposition": `${mostrar ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(nombre)}`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (e) {
    return new Response(dichoDe(e), { status: 502 });
  }
}
