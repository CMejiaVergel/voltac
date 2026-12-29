import { caeEn, estadoCotizacion } from "@voltac/core/accounting/comun";
import { cotizacionesVivas, pendientes as facturas, porFacturar } from "@voltac/core/accounting/informes";
import { diasHasta, esDia, hoy, sumarDias } from "@voltac/core/fechas";
import { puedeAcceder, type Rol } from "@voltac/core/roles";
import { currentVertical } from "@voltac/core/vertical";
import { baseGestion } from "@voltac/core/gestion/base";
import { sinContactar, toca } from "@voltac/core/prospectos/comun";

export interface Pendiente {
  href: string;
  /** De quién es el color. */
  seccion: string;
  cuantos: number;
  que: string;
}

/** Lo que pide atención hoy en cada sección, solo de las que la persona puede abrir. */
export async function pendientes(rol: Rol): Promise<Pendiente[]> {
  const db = await baseGestion();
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
  if (puedeAcceder(rol, "/admin/gestion")) {
    const [tickets, tareas] = await Promise.all([
      db.get("SELECT COUNT(*) n FROM tickets WHERE estado != 'resuelto' AND limite <= ?", [dia]),
      db.get("SELECT COUNT(*) n FROM gestion_tareas t JOIN gestion g ON g.id = t.gestion_id WHERE g.estado IN ('planeado', 'activo') AND t.clase != 'etapa' AND t.estado != 'hecha' AND t.termina <= ?", [dia]),
    ]);
    poner("/admin/gestion", "?ver=tickets", tickets.n, "Ticket por resolver hoy", "Tickets por resolver hoy");
    poner("/admin/gestion", "", tareas.n, "Tarea de proyecto para hoy", "Tareas de proyecto para hoy");
    if (currentVertical() === "energy") {
      const solar = await (await import("@voltac/core/gestion/solar/base")).baseSolar();
      const de = "JOIN gestion g ON g.id = x.gestion_id WHERE g.estado IN ('planeado', 'activo')";
      const [material, tramite] = await Promise.all([
        solar.get(`SELECT COUNT(*) n, MIN(x.gestion_id) id FROM fv_materiales x ${de} AND x.estado = 'pedido' AND x.llega <= ?`, [dia]),
        solar.get(`SELECT COUNT(*) n, MIN(x.gestion_id) id FROM fv_tramites x ${de} AND x.estado NOT IN ('aprobado', 'no_aplica') AND x.limite <= ?`, [dia]),
      ]);
      poner("/admin/gestion", `/${material.id}?ver=materiales`, material.n, "Material que ya debía llegar", "Materiales que ya debían llegar");
      poner("/admin/gestion", `/${tramite.id}?ver=tramites`, tramite.n, "Trámite por responder", "Trámites por responder");
    }
  }
  if (puedeAcceder(rol, "/admin/clientes")) {
    const { n } = await db.get("SELECT COUNT(*) n FROM empresas WHERE archivada = 0 AND siguiente_en <= ?", [dia]);
    poner("/admin/clientes", "", n, "Cliente por retomar hoy", "Clientes por retomar hoy");
  }
  return lista;
}
