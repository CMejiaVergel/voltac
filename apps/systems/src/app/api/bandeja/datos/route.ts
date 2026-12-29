import { NextResponse } from "next/server";
import { conPermiso } from "@voltac/core/permiso";
import { abrir, cuentas, listar, salidasDe } from "@/lib/bandeja/mensajes";
import { copiar } from "@/lib/bandeja/copiar";
import { misBuzones } from "@/lib/bandeja/base";
import { dichoDe } from "@/lib/bandeja/zoho";

export const dynamic = "force-dynamic";

/** La lista, las cuentas de cada carpeta o una conversación. Cada consulta revisa qué buzones puede ver quien pregunta. */
export async function GET(req: Request) {
  const quien = await conPermiso("/admin/bandeja");
  if (!quien) return NextResponse.json({ success: false, error: "No tienes permiso para esto." }, { status: 403 });
  const q = new URL(req.url).searchParams;
  const n = (c: string) => Number(q.get(c)) || undefined;
  try {
    if (q.has("abrir")) {
      const hilo = await abrir(quien, Number(q.get("abrir")));
      return hilo ? NextResponse.json({ success: true, data: hilo }) : NextResponse.json({ success: false, error: "Ese correo ya no está." }, { status: 404 });
    }
    // «Actualizar» trae lo nuevo de Zoho antes de responder; lo demás sale de la copia, que se pone al día sola.
    if (q.get("traer")) await Promise.all((await misBuzones(quien)).map((b) => copiar(b.id, true)));
    const ver = q.get("ver") ?? undefined;
    const salidas = ver === "borradores" ? await salidasDe(quien, ["borrador"]) : ver === "programados" ? await salidasDe(quien, ["error", "enviando", "cola"]) : null;
    const [lista, cuenta] = await Promise.all([
      salidas ? { mensajes: [], hay: false } : listar(quien, { buzon: n("buzon"), ver, empresa: n("empresa"), carpeta: n("carpeta"), busca: q.get("busca") ?? "", sinLeer: !!q.get("sinLeer"), salta: n("salta") }),
      cuentas(quien),
    ]);
    return NextResponse.json({ success: true, data: { ...lista, salidas, cuenta } });
  } catch (e) {
    console.error("[bandeja]", e);
    return NextResponse.json({ success: false, error: dichoDe(e) }, { status: 502 });
  }
}
