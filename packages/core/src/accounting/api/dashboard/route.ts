import { getDB } from "../../../db";
import { hoy, sumarDias, ultimosMeses } from "../../../fechas";
import { estadoCotizacion } from "../../comun";
import { cotizacionesVivas, pendientes, porFacturar, porMes } from "../../informes";
import { MOVIMIENTOS } from "../../movimientos";
import { responder } from "../../servidor";

/** Cómo va el mes, qué falta por cobrar y por pagar y qué se vence primero. */
export const GET = responder("No se pudo cargar el resumen.", async () => {
  const db = await getDB();
  const dia = hoy();
  const mes = dia.slice(0, 7);
  const meses = ultimosMeses(12);
  const pasado = meses[10];
  // Contra el mes pasado al mismo día: comparar doce días con un mes entero siempre daría que vamos mal.
  const corte = [sumarDias(`${mes}-01`, -1), `${pasado}${dia.slice(7)}`].sort()[0];

  const [mensual, antes, pendiente, cotizaciones, clientes, recientes, otras] = await Promise.all([
    porMes(db, meses, "COP", { desde: `${meses[0]}-01`, hasta: dia }),
    porMes(db, [pasado], "COP", { desde: `${pasado}-01`, hasta: corte }),
    pendientes(db),
    cotizacionesVivas(db),
    db.all(
      `SELECT c.id, c.name, i.currency, SUM(i.total) AS total FROM acc_invoices i JOIN acc_clients c ON c.id = i.third_party_id
       WHERE i.type = 'emitted' AND i.status NOT IN ('Borrador', 'Anulada') AND i.currency = 'COP' AND substr(i.issue_date, 1, 4) = ?
       GROUP BY c.id ORDER BY total DESC LIMIT 5`,
      [dia.slice(0, 4)],
    ),
    db.all(`${MOVIMIENTOS} WHERE t.status != 'Anulado' ORDER BY t.date DESC, t.id DESC LIMIT 6`),
    db.get("SELECT COUNT(*) AS cuantos FROM acc_transactions WHERE status = 'Completado' AND currency != 'COP'"),
  ]);

  return {
    mensual,
    antes: antes[0],
    pendiente,
    esperando: cotizaciones.filter((q) => estadoCotizacion(q) === "Enviada"),
    por_facturar: cotizaciones.filter(porFacturar),
    clientes,
    recientes,
    otras_monedas: otras.cuantos > 0,
  };
});
