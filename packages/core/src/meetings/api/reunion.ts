import { actualizarReunion, borrarReunion, estadoAgente, novedades, ordenar, reunionPorId } from "../index";
import { bien, conSesion, fallo, type ConId } from "./comun";

export const GET = (req: Request, { params }: ConId) =>
  conSesion(async () => {
    const id = Number((await params).id);
    const reunion = await reunionPorId(id);
    if (!reunion) return fallo("Esa reunión no existe.", 404);
    const q = new URL(req.url).searchParams;
    const nuevo = await novedades(id, Number(q.get("rev")) || 0, Number(q.get("rec")) || 0);
    return bien({ reunion, agente: await estadoAgente(), ...nuevo });
  });

export const PATCH = (req: Request, { params }: ConId) =>
  conSesion(async () => {
    const r = await actualizarReunion(Number((await params).id), await req.json());
    return r.ok ? bien() : fallo(r.error);
  });

/** Órdenes al agente: entrar, salir, analizar, preguntar, acta. */
export const POST = (req: Request, { params }: ConId) =>
  conSesion(async () => {
    const d = await req.json();
    const r = await ordenar(Number((await params).id), String(d.accion), d.texto);
    return r.ok ? bien() : fallo(r.error);
  });

export const DELETE = (_req: Request, { params }: ConId) =>
  conSesion(async () => {
    await borrarReunion(Number((await params).id));
    return bien();
  });
