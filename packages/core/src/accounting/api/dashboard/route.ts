import { getDB } from "../../../db";
import { hoy, sumarDias, ultimosMeses } from "../../../fechas";
import { estadoCotizacion } from "../../comun";
import { leerEmpresa, tablaDe } from "../../empresa";
import { efectivo, resultados } from "../../estados";
import { leerLibro, saldos, sumaDe } from "../../libro";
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

  const empresa = await leerEmpresa();
  const libro = await leerLibro(db, tablaDe(empresa));
  const ano = dia.slice(0, 4);
  const [delMes, delAno, hasta] = [resultados(libro, `${mes}-01`, dia), resultados(libro, `${ano}-01-01`, dia), saldos(libro, dia)];
  let tablero = {};
  try {
    tablero = JSON.parse(empresa.tablero || "{}");
  } catch {}

  return {
    /** Lo contable, de donde también salen los informes: los dos tienen que decir lo mismo. */
    libro: {
      disponible: efectivo(libro, dia),
      ventas_mes: Math.round((delMes.ventas - delMes.devoluciones) * 100) / 100,
      ventas_ano: Math.round((delAno.ventas - delAno.devoluciones) * 100) / 100,
      gano_mes: delMes.neta,
      gano_ano: delAno.neta,
      iva: Math.round(-sumaDe(hasta, "2408") * 100) / 100,
      retenciones: Math.round(-sumaDe(hasta, "2365", "2367", "2368") * 100) / 100,
      a_favor: sumaDe(hasta, "1355"),
      avisos: libro.avisos.length,
    },
    tablero,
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
