import { NextResponse } from "next/server";
import { actividadesAtrasadas, actividadesEntre, crearActividad } from "../index";
import { esDia, hoy } from "../../fechas";
import { SIN_PERMISO, conPermiso } from "../../permiso";
import { auditar } from "../../usuarios";
import { currentVertical } from "../../vertical";

/** Actividades del calendario editorial: las del rango pedido y, siempre, las que se pasaron de fecha. */

const no = (error: string, status = 400) => NextResponse.json({ success: false, error }, { status });

export async function GET(req: Request) {
  if (!(await conPermiso("/api/contenido"))) return no(SIN_PERMISO, 403);
  const { searchParams } = new URL(req.url);
  const desde = searchParams.get("desde") ?? hoy();
  const hasta = searchParams.get("hasta") ?? hoy();
  if (!esDia(desde) || !esDia(hasta)) return no("Rango de fechas inválido.");

  const [actividades, atrasadas] = await Promise.all([actividadesEntre(desde, hasta), actividadesAtrasadas()]);
  return NextResponse.json({ success: true, data: { actividades, atrasadas } });
}

export async function POST(req: Request) {
  const persona = await conPermiso("/api/contenido");
  if (!persona) return no(SIN_PERMISO, 403);
  const datos = await req.json().catch(() => ({}));
  const resultado = await crearActividad(datos, persona.usuario);
  if (!resultado.ok) return no(resultado.error);
  await auditar({ usuario: persona.usuario, rol: persona.rol, vertical: currentVertical(), accion: "actividad_creada", detalle: datos.titulo });
  return NextResponse.json({ success: true, data: { id: resultado.id } });
}
