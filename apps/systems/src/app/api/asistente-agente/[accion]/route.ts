import { NextResponse } from "next/server";
import { ACCIONES_AGENTE, claveAgenteValida } from "@voltac/core/meetings";
import { avanzar, terminar, tomar, turnoDeLlave } from "@/lib/asistente/base";
import { HERRAMIENTAS, listaDeHerramientas, usarHerramienta } from "@/lib/asistente/herramientas";

/**
 * La puerta del servicio que habla con Claude.
 *
 * `tomar`, `avance`, `fin` y `cuota` piden la clave del agente, la misma del de reuniones: los dos
 * corren con el mismo usuario del servidor. `mcp` es lo único que alcanza Claude, y entra con una
 * llave que nace con la pregunta y muere con la respuesta.
 */
export const dynamic = "force-dynamic";
/* eslint-disable @typescript-eslint/no-explicit-any */

export async function POST(req: Request, { params }: { params: Promise<{ accion: string }> }) {
  const { accion } = await params;
  const cabecera = req.headers.get("authorization");
  if (accion === "mcp") return mcp(req, cabecera);
  if (!(await claveAgenteValida(cabecera))) return NextResponse.json({ error: "Clave inválida" }, { status: 401 });
  const d: any = await req.json().catch(() => ({}));
  switch (accion) {
    case "tomar": {
      // Espera un rato antes de decir que no hay nada: así una pregunta empieza enseguida sin preguntar a cada segundo.
      for (let i = 0; i < 40 && !req.signal.aborted; i++) {
        const turno = await tomar();
        if (turno) return NextResponse.json({ turno, dice: Object.fromEntries(Object.entries(HERRAMIENTAS).map(([n, h]) => [n, h.dice])) });
        await new Promise((r) => setTimeout(r, 500));
      }
      return NextResponse.json({ turno: null });
    }
    case "avance":
      return NextResponse.json({ sigue: await avanzar(Number(d.id), d) });
    case "fin":
      await terminar(Number(d.id), d);
      return NextResponse.json({ ok: true });
    case "cuota":
      await ACCIONES_AGENTE.cuota({ sesion: d.sesion, semana: d.semana });
      return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "Acción desconocida" }, { status: 404 });
}
/** Este servidor no abre conversaciones por su cuenta. */
export const GET = () => new Response(null, { status: 405, headers: { Allow: "POST" } });

async function mcp(req: Request, cabecera: string | null) {
  const turno = await turnoDeLlave(cabecera);
  if (!turno) return NextResponse.json({ error: "Llave vencida" }, { status: 401 });
  const m: any = await req.json().catch(() => null);
  const responder = (result: unknown) => NextResponse.json({ jsonrpc: "2.0", id: m.id, result });
  if (!m || typeof m.method !== "string") return NextResponse.json({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Petición inválida" } }, { status: 400 });
  if (m.id === undefined) return new Response(null, { status: 202 });
  switch (m.method) {
    case "initialize":
      return responder({ protocolVersion: String(m.params?.protocolVersion ?? "2025-06-18"), capabilities: { tools: {} }, serverInfo: { name: "panel", version: "1.0.0" } });
    case "ping":
      return responder({});
    case "tools/list":
      return responder({ tools: listaDeHerramientas() });
    case "tools/call": {
      const { texto, mal } = await usarHerramienta(String(m.params?.name), m.params?.arguments, turno);
      return responder({ content: [{ type: "text", text: texto }], isError: mal });
    }
  }
  return NextResponse.json({ jsonrpc: "2.0", id: m.id, error: { code: -32601, message: "Método desconocido" } });
}
