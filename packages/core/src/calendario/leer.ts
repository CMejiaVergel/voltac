import { caeEn } from "@voltac/core/accounting/comun";
import { pendientes as facturas } from "@voltac/core/accounting/informes";
import { actividadesEntre } from "@voltac/core/contenido";
import { TIPO_ETIQUETA, ultimoDia } from "@voltac/core/contenido/types";
import { diaDe, esDia, instante, sumarDias } from "@voltac/core/fechas";
import { reunionesEntre } from "@voltac/core/meetings";
import { cerrada as leadCerrado, etapaDe } from "@voltac/core/prospectos/etapas";
import { puedeAcceder, type Rol } from "@voltac/core/roles";
import { correoDelPanel } from "@voltac/core/panel/correo";
import { baseGestion } from "@voltac/core/gestion/base";
import { vivo } from "@voltac/core/gestion/comun";
import { currentVertical } from "@voltac/core/vertical";
import { ORIGENES, origenesDe, type Cita, type Origen } from "./comun";

/** La hora de Colombia de un instante guardado en hora universal. */
const horaDe = (valor: string) => {
  const f = instante(valor);
  return f ? new Date(+f - 5 * 3_600_000).toISOString().slice(11, 16) : null;
};

/**
 * Todo lo que tiene fecha en el panel, entre dos días.
 *
 * No guarda copias: cada módulo sigue siendo el dueño de lo suyo y aquí se lee. Por eso nada
 * sale dos veces ni queda con una fecha vieja.
 */
export async function citasEntre(desde: string, hasta: string, rol: Rol, usuario: string): Promise<Cita[]> {
  const db = await baseGestion();
  const marca = currentVertical();
  const suyos = origenesDe(marca);
  const ve = (o: Origen) => suyos.includes(o) && puedeAcceder(rol, ORIGENES[o].ruta);
  const dentro = (dia: string | null | undefined): dia is string => esDia(dia) && dia.slice(0, 10) >= desde && dia.slice(0, 10) <= hasta;
  const citas: Cita[] = [];
  const poner = (c: Omit<Cita, "hasta" | "hora" | "minutos" | "detalle" | "cerrada" | "puede"> & Partial<Cita>) =>
    citas.push({ detalle: "", hora: null, minutos: 60, cerrada: false, puede: {}, ...c, dia: c.dia.slice(0, 10), hasta: (c.hasta ?? c.dia).slice(0, 10) });

  const partes: Promise<void>[] = [];

  if (ve("reuniones")) {
    partes.push(
      (async () => {
        const [reuniones, compromisos] = await Promise.all([
          reunionesEntre(desde, hasta),
          db.all(
            `SELECT c.id, c.descripcion, c.responsable, c.fecha, c.hecho, c.reunion_id, r.titulo FROM reu.compromisos c
             JOIN reu.reuniones r ON r.id = c.reunion_id WHERE c.fecha BETWEEN ? AND ?`,
            [desde, hasta],
          ),
        ]);
        for (const r of reuniones) {
          if (r.estado === "cancelada") continue;
          const programada = r.estado === "programada";
          poner({
            clave: `reunion:${r.id}`, origen: "reuniones", que: "Reunión", titulo: r.titulo, dia: r.inicia_en, hora: r.inicia_en.slice(11, 16), minutos: r.duracion_min,
            detalle: programada ? (r.asistir ? "El asistente de reuniones va a entrar" : "El asistente de reuniones no entra") : "",
            cerrada: !programada && !!r.terminada_en, href: `/admin/meetings/${r.id}`, enlace: r.enlace, asiste: r.asistir,
            puede: programada ? { mover: true, responder: true } : {},
          });
        }
        for (const c of compromisos) {
          poner({ clave: `compromiso:${c.id}`, origen: "reuniones", que: "Pendiente de reunión", titulo: c.descripcion, detalle: [c.titulo, c.responsable].filter(Boolean).join(" · "), dia: c.fecha, cerrada: !!c.hecho, href: `/admin/meetings/${c.reunion_id}`, puede: { mover: true, hecha: true } });
        }
      })(),
    );
  }

  if (ve("clientes")) {
    partes.push(
      (async () => {
        const [leads, empresas] = await Promise.all([
          db.all("SELECT id, fullName, company, stage, followUpDate FROM quotes WHERE COALESCE(isDeleted, 0) = 0 AND substr(followUpDate, 1, 10) BETWEEN ? AND ?", [desde, hasta]),
          db.all("SELECT id, nombre, siguiente, siguiente_en FROM empresas WHERE archivada = 0 AND siguiente_en BETWEEN ? AND ?", [desde, hasta]),
        ]);
        for (const l of leads) {
          if (leadCerrado(l.stage)) continue;
          poner({ clave: `lead:${l.id}`, origen: "clientes", que: etapaDe(l.stage) === "Reunión Agendada" ? "Reunión con un lead" : "Seguimiento", titulo: l.fullName, detalle: [l.company, etapaDe(l.stage)].filter(Boolean).join(" · "), dia: l.followUpDate, href: `/admin/leads?id=${l.id}`, puede: { mover: true, hecha: true } });
        }
        for (const e of empresas) poner({ clave: `empresa:${e.id}`, origen: "clientes", que: "Siguiente paso", titulo: e.siguiente || `Retomar a ${e.nombre}`, detalle: e.nombre, dia: e.siguiente_en, href: `/admin/clientes/${e.id}`, puede: { mover: true, hecha: true } });
      })(),
    );
  }

  if (ve("proyectos")) {
    partes.push(
      (async () => {
        const [tareas, tickets] = await Promise.all([
          db.all(
            `SELECT t.id, t.clase, t.titulo, t.estado, t.inicia, t.termina, t.gestion_id, g.nombre proyecto, g.estado del_proyecto FROM gestion_tareas t
             JOIN gestion g ON g.id = t.gestion_id WHERE t.clase != 'etapa' AND t.termina >= ? AND COALESCE(t.inicia, t.termina) <= ?`,
            [desde, hasta],
          ),
          db.all("SELECT k.id, k.titulo, k.estado, k.limite, e.nombre empresa FROM tickets k LEFT JOIN empresas e ON e.id = k.empresa_id WHERE k.limite BETWEEN ? AND ?", [desde, hasta]),
        ]);
        for (const t of tareas) {
          if (!vivo(t.del_proyecto)) continue;
          // Una tarea que dura semanas ocuparía el calendario entero: se muestra el día en que hay que tenerla.
          if (!dentro(t.termina)) continue;
          poner({ clave: `tarea:${t.id}`, origen: "proyectos", que: t.clase === "hito" ? "Hito" : "Tarea", titulo: t.titulo, detalle: t.proyecto, dia: t.termina, cerrada: t.estado === "hecha", href: `/admin/gestion/${t.gestion_id}?tarea=${t.id}`, puede: { mover: true, hecha: true } });
        }
        for (const k of tickets) poner({ clave: `ticket:${k.id}`, origen: "proyectos", que: "Ticket por resolver", titulo: k.titulo, detalle: k.empresa ?? "", dia: k.limite, cerrada: k.estado === "resuelto", href: `/admin/gestion?ver=tickets&ticket=${k.id}`, puede: { mover: true, hecha: true } });
      })(),
    );
  }

  if (marca === "energy" && ve("proyectos")) {
    partes.push(
      (async () => {
        const { baseSolar } = await import("@voltac/core/gestion/solar/base");
        const solar = await baseSolar();
        const vivos = "g.estado IN ('planeado', 'activo', 'pausado')";
        const [materiales, tramites] = await Promise.all([
          solar.all(`SELECT m.id, m.nombre, m.estado, m.llega, m.gestion_id, g.nombre proyecto FROM fv_materiales m JOIN gestion g ON g.id = m.gestion_id WHERE ${vivos} AND m.estado != 'por_comprar' AND m.llega BETWEEN ? AND ?`, [desde, hasta]),
          solar.all(`SELECT t.id, t.nombre, t.ante, t.estado, t.limite, t.gestion_id, g.nombre proyecto FROM fv_tramites t JOIN gestion g ON g.id = t.gestion_id WHERE ${vivos} AND t.estado != 'no_aplica' AND t.limite BETWEEN ? AND ?`, [desde, hasta]),
        ]);
        for (const m of materiales) poner({ clave: `material:${m.id}`, origen: "proyectos", que: "Llega un material", titulo: m.nombre, detalle: m.proyecto, dia: m.llega, cerrada: m.estado !== "pedido", href: `/admin/gestion/${m.gestion_id}?ver=materiales`, puede: { mover: true, hecha: true } });
        for (const t of tramites) poner({ clave: `tramite:${t.id}`, origen: "proyectos", que: "Respuesta de un trámite", titulo: t.nombre, detalle: [t.proyecto, t.ante].filter(Boolean).join(" · "), dia: t.limite, cerrada: t.estado === "aprobado", href: `/admin/gestion/${t.gestion_id}?ver=tramites`, puede: { mover: true, hecha: true } });
      })(),
    );
  }

  if (ve("contabilidad")) {
    partes.push(
      (async () => {
        const [eventos, abiertas, cotizaciones, movimientos] = await Promise.all([
          db.all("SELECT * FROM acc_calendar_events"),
          facturas(db),
          db.all("SELECT q.id, q.number, q.expiry_date, c.name FROM acc_quotes q LEFT JOIN acc_clients c ON c.id = q.client_id WHERE q.status = 'Enviada' AND substr(q.expiry_date, 1, 10) BETWEEN ? AND ?", [desde, hasta]),
          db.all("SELECT id, type, description, substr(date, 1, 10) dia FROM acc_transactions WHERE status = 'Pendiente' AND substr(date, 1, 10) BETWEEN ? AND ?", [desde, hasta]),
        ]);
        for (const m of movimientos) poner({ clave: `movimiento:${m.id}`, origen: "contabilidad", que: m.type === "Ingreso" ? "Ingreso pendiente" : "Pago pendiente", titulo: m.description, dia: m.dia, href: "/admin/accounting/ingresos-egresos?estado=Pendiente" });
        for (let dia = desde; dia <= hasta; dia = sumarDias(dia, 1)) {
          for (const e of eventos) {
            if (!caeEn(e, dia)) continue;
            const repite = e.recurrence && e.recurrence !== "none";
            poner({ clave: `contable:${e.id}${repite ? `:${dia}` : ""}`, origen: "contabilidad", que: e.type === "general" ? "Evento contable" : e.type, titulo: e.title, detalle: e.description ?? "", dia, hora: e.time || null, href: "", evento: e, puede: { editar: true, borrar: true, ...(repite ? {} : { mover: true as const }) } });
          }
        }
        for (const f of abiertas) {
          if (!dentro(f.due_date)) continue;
          const cobrar = f.type === "emitted";
          poner({ clave: `factura:${f.id}`, origen: "contabilidad", que: cobrar ? "Factura por cobrar" : "Factura por pagar", titulo: `${f.number} · ${f.tercero ?? "Sin nombre"}`, detalle: `Faltan ${new Intl.NumberFormat("es-CO", { style: "currency", currency: f.currency || "COP", maximumFractionDigits: 0 }).format(f.saldo)}`, dia: f.due_date, href: `/admin/accounting/facturacion?factura=${f.id}&tipo=${f.type}` });
        }
        for (const q of cotizaciones) poner({ clave: `cotizacion:${q.id}`, origen: "contabilidad", que: "Cotización que vence", titulo: `${q.number} · ${q.name ?? "Sin nombre"}`, dia: q.expiry_date, href: `/admin/accounting/cotizaciones?cotizacion=${q.id}` });
      })(),
    );
  }

  if (ve("web")) {
    partes.push(
      (async () => {
        const [noticias, campanas] = await Promise.all([
          db.all("SELECT id, titulo, estado, fecha_publicacion FROM news_entries WHERE estado = 1"),
          db.all("SELECT name FROM sqlite_master WHERE name = 'correo_campanas'").then((hay) => (hay.length ? db.all("SELECT id, nombre, estado, sale_en FROM correo_campanas WHERE estado = 'programada'") : [])),
        ]);
        for (const n of noticias) {
          const dia = diaDe(n.fecha_publicacion);
          if (dentro(dia)) poner({ clave: `blog:${n.id}`, origen: "web", que: "Publicación del blog", titulo: n.titulo, dia, hora: horaDe(n.fecha_publicacion), cerrada: +(instante(n.fecha_publicacion) ?? 0) <= Date.now(), href: "/admin/news" });
        }
        for (const c of campanas) {
          const dia = diaDe(c.sale_en);
          if (dentro(dia)) poner({ clave: `campana:${c.id}`, origen: "web", que: "Correo masivo programado", titulo: c.nombre, dia, hora: horaDe(c.sale_en), href: "/admin/correos" });
        }
      })(),
    );
  }

  const correo = correoDelPanel();
  if (correo && ve("correo")) {
    partes.push(correo.citas(desde, hasta, usuario, rol).then((c) => void citas.push(...c)));
  }

  partes.push(
    (async () => {
      const deReunion = new Set((await db.all("SELECT actividad_id id FROM reu.compromisos WHERE actividad_id IS NOT NULL")).map((f) => f.id));
      for (const a of await actividadesEntre(desde, hasta)) {
        // El pendiente de una reunión ya salió arriba, con su reunión.
        if (deReunion.has(a.id)) continue;
        // En Energy, solo lo suyo. El calendario de Systems sigue mostrando lo de toda la empresa.
        if (marca === "energy" && a.marca === "systems") continue;
        const deWeb = ["publicacion", "grabacion", "edicion", "campana"].includes(a.tipo);
        if (deWeb && !ve("web")) continue;
        poner({
          clave: `recordatorio:${a.id}`, origen: deWeb ? "web" : "recordatorios", que: TIPO_ETIQUETA[a.tipo], titulo: a.titulo, detalle: a.notas ?? "", dia: a.inicia_en, hasta: ultimoDia(a),
          hora: a.todo_el_dia ? null : a.inicia_en.slice(11, 16), minutos: a.duracion_min, cerrada: a.estado === "hecha" || a.estado === "cancelada", href: "",
          puede: { mover: true, hecha: true, borrar: true, editar: true },
        });
      }
    })(),
  );

  await Promise.all(partes);
  return citas.sort((a, b) => a.dia.localeCompare(b.dia) || (a.hora ?? "").localeCompare(b.hora ?? "") || a.titulo.localeCompare(b.titulo));
}
