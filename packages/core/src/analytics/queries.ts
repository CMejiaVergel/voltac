import { getDB } from "../db";
import { hoy, sumarDias } from "../fechas";
import { origenDe, type Analitica, type CifrasAnalitica } from "./types";

/**
 * Consultas del panel de analítica, por días de Colombia.
 *
 * Los eventos se guardan en hora universal: el día empieza allá a las cinco de la mañana.
 * Contando con `date(at)` a secas, las visitas de la noche salían al día siguiente.
 */

const EMPIEZA = (dia: string) => `${dia} 05:00:00`;
/** La página vista desde el propio panel no es una visita. Quedaron algunas guardadas. */
const REAL = "(referrer IS NULL OR referrer NOT LIKE '%/admin%')";

export async function analitica(dias: number, sitio: string): Promise<Analitica> {
  const db = await getDB();
  const hasta = hoy();
  const desde = sumarDias(hasta, 1 - dias);
  const inicio = EMPIEZA(desde);
  const fin = EMPIEZA(sumarDias(hasta, 1));

  const cifras = async (a: string, b: string): Promise<CifrasAnalitica> => {
    const [e, c] = await Promise.all([
      // Una pestaña olvidada toda la tarde no es alguien leyendo toda la tarde: se cuenta hasta media hora.
      db.get(
        `SELECT COUNT(DISTINCT CASE WHEN event = 'page_view' THEN ipHash END) visitantes,
                COUNT(CASE WHEN event = 'page_view' THEN 1 END) vistas,
                AVG(CASE WHEN event = 'time_spent' AND duration > 0 THEN MIN(duration, 1800) END) segundos,
                AVG(CASE WHEN event = 'page_view' THEN userAgent LIKE '%Mobi%' END) desdeCelular
         FROM analytics_events WHERE at >= ? AND at < ? AND ${REAL}`,
        [a, b],
      ),
      db.get("SELECT COUNT(*) n FROM quotes WHERE source = 'Web' AND COALESCE(isDeleted, 0) = 0 AND datetime(createdAt) >= ? AND datetime(createdAt) < ?", [a, b]),
    ]);
    return { visitantes: e.visitantes, vistas: e.vistas, segundos: Math.round(e.segundos ?? 0), desdeCelular: e.desdeCelular ?? 0, contactos: c.n };
  };

  const [ahora, antes, delDia, paginas, llegadas, eventos] = await Promise.all([
    cifras(inicio, fin),
    cifras(EMPIEZA(sumarDias(desde, -dias)), inicio),
    db.all(
      `SELECT date(at, '-5 hours') dia, COUNT(DISTINCT ipHash) visitantes, COUNT(*) vistas
       FROM analytics_events WHERE event = 'page_view' AND at >= ? AND at < ? AND ${REAL} GROUP BY dia`,
      [inicio, fin],
    ),
    db.all(`SELECT path, COUNT(*) vistas FROM analytics_events WHERE event = 'page_view' AND at >= ? AND at < ? AND ${REAL} GROUP BY path ORDER BY vistas DESC LIMIT 8`, [inicio, fin]),
    db.all(`SELECT DISTINCT referrer, ipHash FROM analytics_events WHERE event = 'page_view' AND at >= ? AND at < ? AND ${REAL}`, [inicio, fin]),
    db.all(`SELECT id, at, event, path, referrer, duration FROM analytics_events WHERE at >= ? AND at < ? AND ${REAL} ORDER BY at DESC LIMIT 300`, [inicio, fin]),
  ]);

  const personas = new Map<string, Set<string>>();
  for (const { referrer, ipHash } of llegadas) {
    const nombre = origenDe(referrer);
    // Quien pasa de una página a otra del mismo sitio no está llegando.
    if (nombre === sitio) continue;
    if (!personas.has(nombre)) personas.set(nombre, new Set());
    personas.get(nombre)!.add(ipHash);
  }

  // Los días sin visitas también cuentan: sin ellos la gráfica los saltaba y parecía que no los hubo.
  const conVisitas = new Map(delDia.map((d) => [d.dia, d]));
  return {
    desde,
    hasta,
    ahora,
    antes,
    porDia: Array.from({ length: dias }, (_, i) => {
      const dia = sumarDias(desde, i);
      return conVisitas.get(dia) ?? { dia, visitantes: 0, vistas: 0 };
    }),
    paginas,
    origenes: [...personas].map(([nombre, quienes]) => ({ nombre, visitantes: quienes.size })).sort((a, b) => b.visitantes - a.visitantes).slice(0, 8),
    eventos,
  };
}
