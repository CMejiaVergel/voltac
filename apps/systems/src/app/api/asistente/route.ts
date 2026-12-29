import { NextResponse } from "next/server";
import { conPermiso } from "@voltac/core/permiso";
import { charlas, estadoAsistente, leerCharla } from "@/lib/asistente/base";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!(await conPermiso("/admin/asistente"))) return NextResponse.json({ success: false, error: "No tienes permiso para esto." }, { status: 403 });
  const id = Number(new URL(req.url).searchParams.get("charla"));
  const [turnos, lista, estado] = await Promise.all([id ? leerCharla(id) : [], charlas(), estadoAsistente()]);
  return NextResponse.json({ success: true, data: { turnos, charlas: lista, estado } });
}
