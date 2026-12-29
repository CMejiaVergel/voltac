import { CAMPOS_EMPRESA, leerEmpresa } from "../../empresa";
import { Aviso, cuerpo, enTransaccion, responder } from "../../servidor";
import { sesionActual } from "../../../sesion";

export const GET = responder("No se pudieron cargar los datos de la empresa.", leerEmpresa);

/** Contabilidad los lee para armar los documentos; cambiarlos es del propietario. */
export const PUT = responder("No se pudieron guardar los datos de la empresa.", async (req) => {
  if ((await sesionActual())?.rol !== "propietario") throw new Aviso("Solo el propietario puede cambiar estos datos.", 403);
  const d = await cuerpo(req);
  await enTransaccion(async (db) => {
    for (const campo of CAMPOS_EMPRESA) {
      if (d[campo] === undefined) continue;
      await db.run(
        "INSERT INTO acc_ajustes (clave, valor) VALUES (?, ?) ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor",
        [campo, String(d[campo]).trim()],
      );
    }
  });
  return leerEmpresa();
});
