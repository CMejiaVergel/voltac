import { compromisosAbiertos, crearReunion, estadoAgente, ordenar, reunionesEntre } from "../index";
import { bien, conSesion, fallo } from "./comun";

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

export const GET = (req: Request) =>
  conSesion(async () => {
    const q = new URL(req.url).searchParams;
    const desde = q.get("desde") ?? "";
    const hasta = q.get("hasta") ?? "";
    if (!FECHA.test(desde) || !FECHA.test(hasta)) return fallo("Rango de fechas inválido.");
    const [reuniones, pendientes, agente] = await Promise.all([
      reunionesEntre(desde, hasta),
      compromisosAbiertos(),
      estadoAgente(),
    ]);
    // El mes no necesita el acta entera de cada reunión.
    return bien({ reuniones: reuniones.map((r) => ({ ...r, acta: null, analisis: null })), pendientes, agente });
  });

export const POST = (req: Request) =>
  conSesion(async () => {
    const d = await req.json();
    const r = await crearReunion(d);
    if (!r.ok) return fallo(r.error);
    if (d.entrar_ya) await ordenar(r.id, "entrar");
    return bien({ id: r.id });
  });
