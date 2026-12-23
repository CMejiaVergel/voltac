import { auditar } from "../../usuarios";
import { currentVertical } from "../../vertical";
import { nuevaClaveAgente } from "../index";
import { bien, conSesion } from "./comun";

/** Crea la clave del agente. Se ve una sola vez; crear otra anula la anterior. */
export const POST = () =>
  conSesion(async (usuario) => {
    const clave = await nuevaClaveAgente();
    await auditar({ usuario, rol: "propietario", vertical: currentVertical(), accion: "clave_agente_reuniones" });
    return bien({ clave });
  });
