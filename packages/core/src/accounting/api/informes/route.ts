import { getDB } from "../../../db";
import { hoy, verDia } from "../../../fechas";
import { INFORMES, esInforme, type Informe } from "../../catalogo";
import { leerEmpresa, tablaDe } from "../../empresa";
import { armarInforme } from "../../estados";
import { leerPeriodo } from "../../informes";
import { Aviso, responder } from "../../servidor";

export const GET = responder("No se pudo calcular el informe.", async (req): Promise<Informe> => {
  const busca = new URL(req.url).searchParams;
  const id = busca.get("id");
  if (!esInforme(id)) throw new Aviso("Ese informe no existe.", 404);
  const { desde, hasta } = leerPeriodo(busca);
  const d = INFORMES[id];
  const hecho = await armarInforme(await getDB(), id, { desde, hasta, cuenta: busca.get("cuenta")?.replace(/\D/g, "") || undefined }, tablaDe(await leerEmpresa()));
  return {
    id,
    titulo: d.nombre,
    periodo: d.tiempo === "corte" ? `Al ${verDia(hasta)}` : d.tiempo === "hoy" ? `Al ${verDia(hoy())}` : `Del ${verDia(desde)} al ${verDia(hasta)}`,
    ...hecho,
    notas: hecho.notas ?? [],
  };
});
