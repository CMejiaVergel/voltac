import { actualizarCompromiso } from "../index";
import { bien, conSesion, fallo, type ConId } from "./comun";

export const PATCH = (req: Request, { params }: ConId) =>
  conSesion(async (usuario) => {
    const r = await actualizarCompromiso(Number((await params).id), await req.json(), usuario);
    return r.ok ? bien() : fallo(r.error);
  });
