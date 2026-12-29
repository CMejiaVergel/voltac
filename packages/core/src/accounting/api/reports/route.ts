import { getDB } from "../../../db";
import { informes, leerPeriodo } from "../../informes";
import { responder } from "../../servidor";

export const GET = responder("No se pudieron calcular los informes.", async (req) =>
  informes(await getDB(), leerPeriodo(new URL(req.url).searchParams)),
);
