import { caeEn, estadoCotizacion } from "@voltac/core/accounting/comun";
import { cotizacionesVivas, pendientes as facturas, porFacturar } from "@voltac/core/accounting/informes";
import { actividadesAtrasadas, actividadesEntre } from "@voltac/core/contenido";
import { diasHasta, esDia, hoy, sumarDias } from "@voltac/core/fechas";
import { puedeAcceder, type Rol } from "@voltac/core/roles";
import { getDB } from "@/lib/db";
import { sinContactar, toca } from "./leads/comun";

export interface Pendiente {
  href: string;
  /** De quién es el color. */
  seccion: string;
  cuantos: number;
  que: string;
}

/** Lo que pide atención hoy en cada sección, solo de las que la persona puede abrir. */
export async function pendientes(rol: Rol): Promise<Pendiente[]> {
  const db = await getDB();
  const dia = hoy();
  const lista: Pendiente[] = [];
  const poner = (seccion: string, resto: string, cuantos: number, una: string, varias: string) => {
    if (cuantos) lista.push({ href: seccion + resto, seccion, cuantos, que: cuantos === 1 ? una : varias });
  };

  if (puedeAcceder(rol, "/admin/leads")) {
    const leads = await db.all("SELECT stage, followUpDate FROM quotes WHERE COALESCE(isDeleted, 0) = 0");
    poner("/admin/leads", "?ver=nuevos", leads.filter(sinContactar).length, "Lead sin contactar", "Leads sin contactar");
    poner("/admin/leads", "?ver=seguimiento", leads.filter((l) => toca(l) && !sinContactar(l)).length, "Lead con seguimiento para hoy", "Leads con seguimiento para hoy");
  }
  if (puedeAcceder(rol, "/admin/ia-assistant/tareas")) {
    const { n } = await db.get("SELECT COUNT(*) n FROM tareas WHERE estado = 'pendiente'");
    poner("/admin/ia-assistant", "/tareas", n, "Tarea del asistente", "Tareas del asistente");
  }
  if (puedeAcceder(rol, "/admin/accounting")) {
    const [abiertas, cotizaciones, impuestos] = await Promise.all([facturas(db), cotizacionesVivas(db), db.all("SELECT date, recurrence FROM acc_calendar_events WHERE type = 'Tributario'")]);
    const vencePronto = cotizaciones.filter((q) => estadoCotizacion(q) === "Enviada" && esDia(q.expiry_date) && diasHasta(q.expiry_date) <= 3).length;
    const semana = Array.from({ length: 8 }, (_, i) => sumarDias(dia, i));
    poner("/admin/accounting", "/reportes?ver=cartera", abiertas.filter((f) => f.type === "emitted" && f.dias < 0).length, "Factura vencida por cobrar", "Facturas vencidas por cobrar");
    poner("/admin/accounting", "/reportes?ver=cartera", abiertas.filter((f) => f.type === "received" && f.dias <= 7).length, "Factura por pagar esta semana", "Facturas por pagar esta semana");
    poner("/admin/accounting", "/cotizaciones", cotizaciones.filter(porFacturar).length, "Cotización aceptada sin facturar", "Cotizaciones aceptadas sin facturar");
    poner("/admin/accounting", "/cotizaciones", vencePronto, "Cotización que vence en tres días o menos", "Cotizaciones que vencen en tres días o menos");
    poner("/admin/accounting", "/calendario", impuestos.filter((e) => semana.some((d) => caeEn(e, d))).length, "Impuesto en los próximos siete días", "Impuestos en los próximos siete días");
  }
  if (puedeAcceder(rol, "/admin/contenido")) {
    const [atrasadas, deHoy] = await Promise.all([actividadesAtrasadas(), actividadesEntre(dia, dia)]);
    const abiertas = deHoy.filter((a) => a.estado === "planificada" || a.estado === "en_proceso").length;
    poner("/admin/contenido", "", atrasadas.length + abiertas, "Actividad de contenido para hoy", "Actividades de contenido para hoy");
  }
  return lista;
}
