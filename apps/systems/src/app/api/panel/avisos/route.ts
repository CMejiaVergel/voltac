import { NextResponse } from "next/server";
import { SIN_PERMISO, conPermiso } from "@voltac/core/permiso";
import { avisosDe, marcarVistos } from "@/lib/avisos/leer";

export const dynamic = "force-dynamic";

const fuera = () => NextResponse.json({ success: false, error: SIN_PERMISO }, { status: 401 });

export async function GET() {
  const quien = await conPermiso("/api/panel");
  if (!quien) return fuera();
  try {
    return NextResponse.json({ success: true, data: await avisosDe(quien) });
  } catch (e) {
    console.error("[avisos]", e);
    return NextResponse.json({ success: false, error: "No se pudieron leer los avisos." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const quien = await conPermiso("/api/panel");
  if (!quien) return fuera();
  const { claves } = (await req.json().catch(() => ({}))) as { claves?: unknown };
  if (!Array.isArray(claves) || !claves.every((c) => typeof c === "string")) return NextResponse.json({ success: false, error: "Falta qué avisos." }, { status: 400 });
  await marcarVistos(quien.usuario, claves);
  return NextResponse.json({ success: true, data: null });
}
