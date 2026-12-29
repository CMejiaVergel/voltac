import { diaDe, diasHasta, hoy, sumarDias, verDia } from "@voltac/core/fechas";
import { horaColombia, reunionesEntre } from "@voltac/core/meetings";
import type { Persona } from "@voltac/core/permiso";
import { puedeAcceder } from "@voltac/core/roles";
import { sinContactar } from "@voltac/core/prospectos/comun";
import { correoDelPanel } from "@voltac/core/panel/correo";
import { citasEntre } from "@voltac/core/calendario/leer";
import type { Cita } from "@voltac/core/calendario/comun";
import { currentVertical } from "@voltac/core/vertical";
import { baseGestion } from "@voltac/core/gestion/base";
import type { Aviso } from "./comun";

/** De qué pantalla es cada cita, para que el aviso lleve su color. */
const PANTALLA: Record<string, string> = { reunion: "/admin/meetings", compromiso: "/admin/meetings", lead: "/admin/leads", empresa: "/admin/clientes", tarea: "/admin/gestion", ticket: "/admin/gestion", material: "/admin/gestion", tramite: "/admin/gestion", blog: "/admin/news", campana: "/admin/correos", recordatorio: "/admin/calendario", seguimiento: "/admin/bandeja", programado: "/admin/bandeja" };

/** Lo publicado y lo que sale solo no necesita a nadie. */
const SOLAS = new Set(["blog", "campana", "programado", "cotizacion"]);

function cuando(c: Cita): string {
  const faltan = diasHasta(c.hasta);
  if (faltan < 0) return faltan === -1 ? "era para ayer" : `era para el ${verDia(c.hasta, { day: "numeric", month: "long" })}`;
  return faltan === 0 ? (c.hora ? `hoy a las ${c.hora}` : "hoy") : "mañana";
}

/** Lo que alguien tiene que mirar: se calcula de lo que hay, así que al resolverlo desaparece solo. */
export async function avisosDe({ rol, usuario }: Persona): Promise<Aviso[]> {
  const db = await baseGestion();
  const dia = hoy();
  const ve = (ruta: string) => puedeAcceder(rol, ruta);
  const lista: Omit<Aviso, "visto">[] = [];

  const [citas, actas, leads, facturas, correo] = await Promise.all([
    citasEntre(sumarDias(dia, -60), sumarDias(dia, 1), rol, usuario),
    ve("/admin/meetings") && currentVertical() !== "energy" ? reunionesEntre(sumarDias(dia, -3), dia) : [],
    ve("/admin/leads") ? db.all("SELECT id, fullName, company, stage, createdAt FROM quotes WHERE COALESCE(isDeleted, 0) = 0 ORDER BY id DESC LIMIT 200") : [],
    ve("/admin/accounting") ? db.all("SELECT id, number FROM acc_quotes WHERE status = 'Aceptada' AND id NOT IN (SELECT quote_id FROM acc_invoices WHERE quote_id IS NOT NULL AND status != 'Anulada')") : [],
    correoDelPanel()?.avisos(usuario, rol) ?? [],
  ]);

  lista.push(...correo);
  for (const l of leads.filter(sinContactar)) lista.push({ clave: `nuevo:${l.id}`, seccion: "/admin/leads", titulo: `${l.fullName} espera que lo contacten`, detalle: [l.company, `Llegó el ${verDia(diaDe(l.createdAt), { day: "numeric", month: "long" })}`].filter(Boolean).join(" · "), href: `/admin/leads?id=${l.id}` });
  for (const r of actas) {
    if (r.estado === "lista") lista.push({ clave: `acta:${r.id}`, seccion: "/admin/meetings", titulo: `Acta lista: ${r.titulo}`, detalle: "Con los pendientes que quedaron.", href: `/admin/meetings/${r.id}` });
    if (r.estado === "error") lista.push({ clave: `fallo:${r.id}`, seccion: "/admin/meetings", titulo: `El asistente no pudo entrar: ${r.titulo}`, detalle: r.detalle_estado ?? "", href: `/admin/meetings/${r.id}` });
  }
  const ahora = horaColombia().slice(11, 16);
  for (const c of citas) {
    const clase = c.clave.split(":")[0];
    if (c.cerrada || SOLAS.has(clase)) continue;
    // Una reunión de ayer ya pasó, se haya hecho o no; y un impuesto viejo no se sabe si se pagó.
    if ((clase === "reunion" || clase === "contable") && (c.dia < dia || (c.dia === dia && !!c.hora && c.hora < ahora))) continue;
    // De mañana solo se avisa lo que tiene hora o plata de por medio.
    if (c.dia > dia && !["reunion", "contable", "factura"].includes(clase)) continue;
    lista.push({ clave: `${c.clave}@${c.hasta}`, seccion: PANTALLA[clase] ?? "/admin/accounting", titulo: c.titulo, detalle: `${c.que}, ${cuando(c)}${c.detalle && clase !== "contable" && clase !== "recordatorio" ? ` · ${c.detalle}` : ""}`, href: c.href || `/admin/calendario?dia=${c.dia}&cita=${encodeURIComponent(c.clave)}` });
  }
  for (const q of facturas) lista.push({ clave: `aceptada:${q.id}`, seccion: "/admin/accounting", titulo: `La cotización ${q.number} está aceptada y sin facturar`, detalle: "Cotización por facturar", href: `/admin/accounting/cotizaciones?cotizacion=${q.id}` });

  const vistos = new Set((await db.all("SELECT clave FROM panel_vistos WHERE usuario = ?", [usuario])).map((f) => f.clave));
  return lista.map((a) => ({ ...a, visto: vistos.has(a.clave) }));
}

export async function marcarVistos(usuario: string, claves: string[]) {
  const db = await baseGestion();
  for (const clave of claves.slice(0, 500)) await db.run("INSERT OR IGNORE INTO panel_vistos (usuario, clave) VALUES (?, ?)", [usuario, clave.slice(0, 120)]);
  await db.run("DELETE FROM panel_vistos WHERE en < datetime('now', '-180 days')");
}
