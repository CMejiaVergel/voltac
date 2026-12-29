import { NextResponse } from "next/server";
import { actualizarActividad, borrarActividad } from "../../index";
import { SIN_PERMISO, conPermiso } from "../../../permiso";
import { auditar } from "../../../usuarios";
import { currentVertical } from "../../../vertical";

type Contexto = { params: Promise<{ id: string }> };
const no = (error: string, status = 400) => NextResponse.json({ success: false, error }, { status });

export async function PATCH(req: Request, { params }: Contexto) {
  if (!(await conPermiso("/api/contenido"))) return no(SIN_PERMISO, 403);
  const resultado = await actualizarActividad(Number((await params).id), await req.json().catch(() => ({})));
  return resultado.ok ? NextResponse.json({ success: true }) : no(resultado.error);
}

export async function DELETE(_req: Request, { params }: Contexto) {
  const persona = await conPermiso("/api/contenido");
  if (!persona) return no(SIN_PERMISO, 403);
  const titulo = await borrarActividad(Number((await params).id));
  if (titulo) await auditar({ usuario: persona.usuario, rol: persona.rol, vertical: currentVertical(), accion: "actividad_borrada", detalle: titulo });
  return NextResponse.json({ success: true });
}
