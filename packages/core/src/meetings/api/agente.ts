import { NextResponse } from "next/server";
import { ACCIONES_AGENTE, claveAgenteValida } from "../index";

/**
 * Puerta del agente que corre en el PC del dueño.
 *
 * Vive fuera de `/api/meetings` porque no hay sesión de navegador detrás: es
 * código llamando a código, con su propia clave. Ver `nuevaClaveAgente`.
 */
export async function POST(req: Request, { params }: { params: Promise<{ accion: string }> }) {
  if (!(await claveAgenteValida(req.headers.get("authorization")))) {
    return NextResponse.json({ error: "Clave del agente inválida" }, { status: 401 });
  }
  const { accion } = await params;
  if (!Object.hasOwn(ACCIONES_AGENTE, accion)) {
    return NextResponse.json({ error: "Acción desconocida" }, { status: 404 });
  }
  try {
    return NextResponse.json({ ok: true, ...(await ACCIONES_AGENTE[accion](await req.json())) });
  } catch (err) {
    console.error("[meetings-agente]", accion, err);
    return NextResponse.json({ error: err instanceof Error ? err.message : "Error" }, { status: 500 });
  }
}
