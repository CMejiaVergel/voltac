import { hoy, sumarDias } from "@voltac/core/fechas";
import { currentVertical } from "@voltac/core/vertical";
import { baseGestion } from "./base";
import {
  CLASES_TICKET, ESTADOS_PROYECTO, ESTADOS_TAREA, ESTADOS_TICKET, PLANTILLAS, PRIORIDADES, limiteDe, tiposDe,
  type NotaCorta, type Proyecto, type Tarea, type Ticket, type TipoProyecto,
} from "./comun";

/** Proyectos, sus tareas y sus tickets. Quien llama ya comprobó el permiso. */

export type Falla = { error: string };
type Hecho = Falla | undefined;
const YA_NO: Falla = { error: "Eso ya no existe. Actualiza la página." };
const texto = (v: unknown, largo = 200) => String(v ?? "").trim().slice(0, largo);
const dia = (v: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v ?? "")) ? String(v) : null);

const PROYECTO = `SELECT g.*, e.nombre empresa, e.tono FROM gestion g LEFT JOIN empresas e ON e.id = g.empresa_id`;
const TICKET = `SELECT k.*, g.nombre proyecto, e.nombre empresa FROM tickets k LEFT JOIN gestion g ON g.id = k.gestion_id LEFT JOIN empresas e ON e.id = k.empresa_id`;

export interface ProyectoConAvance extends Proyecto {
  tareas: number;
  hechas: number;
  atrasadas: number;
  tickets: number;
  proximo: { titulo: string; termina: string } | null;
}

export async function listarProyectos(empresa?: number): Promise<ProyectoConAvance[]> {
  const db = await baseGestion();
  // Por separado: el módulo solar usa este archivo, y Systems no necesita sus tablas.
  if (currentVertical() === "energy") await (await import("./solar/datos")).cotizacionesAlDia();
  const [filas, tareas, tickets] = await Promise.all([
    db.all(`${PROYECTO} ${empresa ? "WHERE g.empresa_id = ?" : ""} ORDER BY CASE g.estado WHEN 'activo' THEN 0 WHEN 'planeado' THEN 1 WHEN 'pausado' THEN 2 ELSE 3 END, g.termina IS NULL, g.termina, g.id DESC`, empresa ? [empresa] : []),
    db.all("SELECT gestion_id, titulo, estado, termina FROM gestion_tareas WHERE clase != 'etapa' ORDER BY termina IS NULL, termina, orden"),
    db.all("SELECT gestion_id id, COUNT(*) n FROM tickets WHERE estado != 'resuelto' AND gestion_id IS NOT NULL GROUP BY gestion_id"),
  ]);
  const ahora = hoy();
  return filas.map((g) => {
    const suyas = tareas.filter((t) => t.gestion_id === g.id);
    const abiertas = suyas.filter((t) => t.estado !== "hecha");
    const proximo = abiertas.find((t) => t.termina);
    return {
      ...g,
      tareas: suyas.length,
      hechas: suyas.length - abiertas.length,
      atrasadas: abiertas.filter((t) => t.termina && t.termina < ahora).length,
      tickets: tickets.find((t) => t.id === g.id)?.n ?? 0,
      proximo: proximo ? { titulo: proximo.titulo, termina: proximo.termina } : null,
    };
  });
}

export async function leerProyecto(id: number) {
  const db = await baseGestion();
  const proyecto = await db.get<Proyecto>(`${PROYECTO} WHERE g.id = ?`, [id]);
  if (!proyecto) return null;
  const [tareas, tickets, usuarios, notas] = await Promise.all([
    db.all<Tarea[]>("SELECT * FROM gestion_tareas WHERE gestion_id = ? ORDER BY orden, id", [id]),
    db.all<Ticket[]>(`${TICKET} WHERE k.gestion_id = ? ORDER BY k.estado = 'resuelto', k.limite IS NULL, k.limite`, [id]),
    db.all<{ id: number; nombre: string; correo: string; cargo: string; activo: number }[]>("SELECT * FROM gestion_usuarios WHERE gestion_id = ? ORDER BY activo DESC, nombre", [id]),
    db.all<NotaCorta[]>("SELECT * FROM gestion_notas WHERE gestion_id = ? ORDER BY id DESC LIMIT 100", [id]),
  ]);
  return { proyecto, tareas, tickets, usuarios, notas };
}

export async function anotarProyecto(id: number, que: string, autor: string, automatica = true) {
  const db = await baseGestion();
  await db.run("INSERT INTO gestion_notas (gestion_id, texto, autor, automatica) VALUES (?, ?, ?, ?)", [id, que, autor, automatica ? 1 : 0]);
}

export type DatosProyecto = Partial<Record<"nombre" | "tipo" | "producto" | "estado" | "inicia" | "termina" | "objetivo" | "responsable", string>> & { empresa_id?: number | null };

/** Lo crea con su cronograma, para empezar corrigiendo fechas y no escribiendo todo. */
export async function crearProyecto(d: DatosProyecto, autor: string, conPlantilla = true): Promise<Falla | { id: number }> {
  const nombre = texto(d.nombre, 120);
  if (!nombre) return { error: "Escribe el nombre del proyecto." };
  if (!tiposDe(currentVertical()).includes(d.tipo as TipoProyecto)) return { error: "Elige qué clase de proyecto es." };
  const inicia = dia(d.inicia) ?? hoy();
  const pasos = conPlantilla ? PLANTILLAS[d.tipo as TipoProyecto] : [];
  const termina = dia(d.termina) ?? (pasos.length ? sumarDias(inicia, pasos.at(-1)!.dias[1]) : null);
  if (termina && termina < inicia) return { error: "La fecha final queda antes del inicio." };

  const db = await baseGestion();
  const { lastID } = await db.run(
    "INSERT INTO gestion (nombre, tipo, empresa_id, producto, estado, inicia, termina, objetivo, responsable, creado_por) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [nombre, d.tipo, d.empresa_id || null, texto(d.producto), inicia <= hoy() ? "activo" : "planeado", inicia, termina, texto(d.objetivo, 2000), texto(d.responsable), autor],
  );
  const id = lastID!;
  let orden = 0;
  for (const p of pasos) {
    const etapa = await db.run("INSERT INTO gestion_tareas (gestion_id, clase, titulo, inicia, termina, orden) VALUES (?, 'etapa', ?, ?, ?, ?)", [id, p.titulo, sumarDias(inicia, p.dias[0]), sumarDias(inicia, p.dias[1]), ++orden]);
    // Cada tarea ocupa desde que termina la anterior: así el cronograma dice cuánto tiempo hay.
    let libre = p.dias[0];
    for (const t of p.tareas) {
      const cuando = sumarDias(inicia, t.dia);
      const desde = t.hito ? cuando : sumarDias(inicia, Math.min(libre, t.dia));
      libre = t.dia + 1;
      await db.run("INSERT INTO gestion_tareas (gestion_id, etapa_id, clase, titulo, inicia, termina, orden) VALUES (?, ?, ?, ?, ?, ?, ?)", [id, etapa.lastID, t.hito ? "hito" : "tarea", t.titulo, desde, cuando, ++orden]);
    }
  }
  await anotarProyecto(id, "Proyecto creado.", autor);
  return { id };
}

const ROTULO: Record<string, string> = { nombre: "Nombre", tipo: "Clase", producto: "Producto", estado: "Estado", inicia: "Inicio", termina: "Final", objetivo: "Objetivo", responsable: "Responsable", empresa_id: "Empresa" };

export async function guardarProyecto(id: number, d: DatosProyecto, autor: string): Promise<Hecho> {
  const db = await baseGestion();
  const antes = await db.get("SELECT * FROM gestion WHERE id = ?", [id]);
  if (!antes) return YA_NO;
  const nuevo: Record<string, unknown> = {};
  if (d.nombre !== undefined) nuevo.nombre = texto(d.nombre, 120);
  if (d.tipo !== undefined) nuevo.tipo = d.tipo;
  if (d.estado !== undefined) nuevo.estado = d.estado;
  if (d.producto !== undefined) nuevo.producto = texto(d.producto);
  if (d.objetivo !== undefined) nuevo.objetivo = texto(d.objetivo, 2000);
  if (d.responsable !== undefined) nuevo.responsable = texto(d.responsable);
  if (d.inicia !== undefined) nuevo.inicia = dia(d.inicia);
  if (d.termina !== undefined) nuevo.termina = dia(d.termina);
  if (d.empresa_id !== undefined) nuevo.empresa_id = d.empresa_id || null;
  if (nuevo.nombre === "") return { error: "Escribe el nombre del proyecto." };
  if (nuevo.tipo && !tiposDe(currentVertical()).includes(nuevo.tipo as TipoProyecto)) return { error: "Elige qué clase de proyecto es." };
  if (nuevo.estado && !(String(nuevo.estado) in ESTADOS_PROYECTO)) return { error: "Elige el estado." };
  const inicia = (nuevo.inicia ?? antes.inicia) as string | null;
  const termina = (nuevo.termina ?? antes.termina) as string | null;
  if (inicia && termina && termina < inicia) return { error: "La fecha final queda antes del inicio." };

  const cambios = Object.keys(nuevo).filter((c) => (nuevo[c] ?? "") !== (antes[c] ?? ""));
  if (!cambios.length) return;
  await db.run(`UPDATE gestion SET ${cambios.map((c) => `${c} = ?`).join(", ")}, actualizado_en = datetime('now') WHERE id = ?`, [...cambios.map((c) => nuevo[c]), id]);
  if (cambios.includes("estado")) await anotarProyecto(id, `Pasó a «${ESTADOS_PROYECTO[nuevo.estado as keyof typeof ESTADOS_PROYECTO]}».`, autor);
  const otros = cambios.filter((c) => c !== "estado").map((c) => ROTULO[c]);
  if (otros.length) await anotarProyecto(id, `Cambió: ${otros.join(", ").toLowerCase()}.`, autor);
}

/** Corre todo el cronograma, o solo lo que falta por hacer desde un día. */
export async function correrCronograma(id: number, dias: number, desde: string | null, autor: string): Promise<Hecho> {
  if (!Number.isInteger(dias) || !dias || Math.abs(dias) > 365) return { error: "Escribe cuántos días." };
  const db = await baseGestion();
  if (!(await db.get("SELECT 1 FROM gestion WHERE id = ?", [id]))) return YA_NO;
  const paso = `${dias > 0 ? "+" : ""}${dias} days`;
  await db.run(`UPDATE gestion_tareas SET inicia = date(inicia, ?), termina = date(termina, ?) WHERE gestion_id = ? AND estado != 'hecha' AND termina IS NOT NULL ${desde ? "AND COALESCE(inicia, termina) >= ?" : ""}`, desde ? [paso, paso, id, desde] : [paso, paso, id]);
  // Una etapa que ya había empezado no se mueve entera, pero no puede terminar antes que lo suyo.
  await db.run("UPDATE gestion_tareas AS e SET termina = MAX(e.termina, COALESCE((SELECT MAX(t.termina) FROM gestion_tareas t WHERE t.etapa_id = e.id), e.termina)) WHERE e.gestion_id = ? AND e.clase = 'etapa'", [id]);
  await db.run(`UPDATE gestion SET termina = MAX(COALESCE((SELECT MAX(termina) FROM gestion_tareas WHERE gestion_id = gestion.id), termina), COALESCE(inicia, '')) ${desde ? "" : ", inicia = date(inicia, ?)"} WHERE id = ?`, desde ? [id] : [paso, id]);
  await anotarProyecto(id, `Cronograma ${dias > 0 ? "aplazado" : "adelantado"} ${Math.abs(dias)} ${Math.abs(dias) === 1 ? "día" : "días"}.`, autor);
}

export async function borrarProyecto(id: number): Promise<Hecho> {
  const db = await baseGestion();
  return (await db.run("DELETE FROM gestion WHERE id = ?", [id])).changes ? undefined : YA_NO;
}

export type DatosTarea = Partial<Record<"titulo" | "detalle" | "clase" | "estado" | "prioridad" | "responsable" | "inicia" | "termina", string>> & { etapa_id?: number | null };

export async function guardarTarea(gestion: number, id: number | null, d: DatosTarea, autor: string): Promise<Falla | { id: number }> {
  const db = await baseGestion();
  if (!(await db.get("SELECT 1 FROM gestion WHERE id = ?", [gestion]))) return YA_NO;
  const titulo = texto(d.titulo, 160);
  if (!titulo) return { error: "Escribe qué hay que hacer." };
  const clase = ["etapa", "tarea", "hito"].includes(d.clase ?? "") ? d.clase! : "tarea";
  const estado = d.estado && d.estado in ESTADOS_TAREA ? d.estado : "por_hacer";
  const termina = dia(d.termina);
  const inicia = clase === "hito" ? termina : (dia(d.inicia) ?? termina);
  if (inicia && termina && termina < inicia) return { error: "Termina antes de empezar. Revisa las fechas." };
  const etapa = clase === "etapa" || !d.etapa_id ? null : ((await db.get("SELECT id FROM gestion_tareas WHERE id = ? AND gestion_id = ? AND clase = 'etapa'", [d.etapa_id, gestion]))?.id ?? null);
  const valores = [clase, titulo, texto(d.detalle, 4000), estado, PRIORIDADES.includes(d.prioridad as never) ? d.prioridad : "Media", texto(d.responsable), inicia, termina, etapa];
  if (id) {
    const antes = await db.get("SELECT estado, hecha_en FROM gestion_tareas WHERE id = ? AND gestion_id = ?", [id, gestion]);
    if (!antes) return YA_NO;
    await db.run("UPDATE gestion_tareas SET clase = ?, titulo = ?, detalle = ?, estado = ?, prioridad = ?, responsable = ?, inicia = ?, termina = ?, etapa_id = ?, hecha_en = CASE WHEN ? = 'hecha' THEN COALESCE(hecha_en, datetime('now')) END WHERE id = ?", [...valores, estado, id]);
    if (antes.estado !== estado) await anotarProyecto(gestion, `«${titulo}»: ${ESTADOS_TAREA[estado as keyof typeof ESTADOS_TAREA].toLowerCase()}.`, autor);
    return { id };
  }
  const { lastID } = await db.run(
    "INSERT INTO gestion_tareas (clase, titulo, detalle, estado, prioridad, responsable, inicia, termina, etapa_id, gestion_id, orden, hecha_en) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, (SELECT COALESCE(MAX(orden), 0) + 1 FROM gestion_tareas WHERE gestion_id = ?), CASE WHEN ? = 'hecha' THEN datetime('now') END)",
    [...valores, gestion, gestion, estado],
  );
  return { id: lastID! };
}

export async function marcarTarea(id: number, estado: string, autor: string): Promise<Hecho> {
  if (!(estado in ESTADOS_TAREA)) return { error: "Ese estado no existe." };
  const db = await baseGestion();
  const t = await db.get("SELECT gestion_id, titulo, estado FROM gestion_tareas WHERE id = ?", [id]);
  if (!t) return YA_NO;
  if (t.estado === estado) return;
  await db.run("UPDATE gestion_tareas SET estado = ?, hecha_en = CASE WHEN ? = 'hecha' THEN datetime('now') END WHERE id = ?", [estado, estado, id]);
  await anotarProyecto(t.gestion_id, `«${t.titulo}»: ${ESTADOS_TAREA[estado as keyof typeof ESTADOS_TAREA].toLowerCase()}.`, autor);
}

export async function borrarTarea(id: number): Promise<Hecho> {
  const db = await baseGestion();
  await db.run("UPDATE gestion_tareas SET etapa_id = NULL WHERE etapa_id = ?", [id]);
  return (await db.run("DELETE FROM gestion_tareas WHERE id = ?", [id])).changes ? undefined : YA_NO;
}

export async function guardarUsuario(gestion: number, d: { id?: number; nombre: string; correo: string; cargo: string; activo: boolean }): Promise<Hecho> {
  const nombre = texto(d.nombre, 120);
  if (!nombre) return { error: "Escribe el nombre." };
  const correo = texto(d.correo);
  if (correo && !/^\S+@\S+\.\S+$/.test(correo)) return { error: "El correo no está bien escrito." };
  const db = await baseGestion();
  const valores = [nombre, correo, texto(d.cargo), d.activo ? 1 : 0, gestion];
  if (!d.id) {
    await db.run("INSERT INTO gestion_usuarios (nombre, correo, cargo, activo, gestion_id) VALUES (?, ?, ?, ?, ?)", valores);
    return;
  }
  return (await db.run("UPDATE gestion_usuarios SET nombre = ?, correo = ?, cargo = ?, activo = ? WHERE gestion_id = ? AND id = ?", [...valores, d.id])).changes ? undefined : YA_NO;
}
export async function borrarUsuario(id: number): Promise<Hecho> {
  return (await (await baseGestion()).run("DELETE FROM gestion_usuarios WHERE id = ?", [id])).changes ? undefined : YA_NO;
}

/* ── Tickets ───────────────────────────────────────────────────────────── */

export async function listarTickets(): Promise<Ticket[]> {
  const db = await baseGestion();
  return db.all<Ticket[]>(`${TICKET} ORDER BY k.estado = 'resuelto', k.limite IS NULL, k.limite, k.id DESC LIMIT 500`);
}

export async function leerTicket(id: number) {
  const db = await baseGestion();
  const ticket = await db.get<Ticket>(`${TICKET} WHERE k.id = ?`, [id]);
  if (!ticket) return null;
  return { ticket, notas: await db.all<NotaCorta[]>("SELECT * FROM ticket_notas WHERE ticket_id = ? ORDER BY id DESC", [id]) };
}

export type DatosTicket = Partial<Record<"titulo" | "detalle" | "clase" | "prioridad" | "estado" | "reporta" | "correo" | "limite" | "correo_ref", string>> & { gestion_id?: number | null; empresa_id?: number | null };

export async function anotarTicket(id: number, que: string, autor: string, automatica = true) {
  await (await baseGestion()).run("INSERT INTO ticket_notas (ticket_id, texto, autor, automatica) VALUES (?, ?, ?, ?)", [id, que, autor, automatica ? 1 : 0]);
}

export async function crearTicket(d: DatosTicket, autor: string): Promise<Falla | { id: number }> {
  const titulo = texto(d.titulo, 160);
  if (!titulo) return { error: "Escribe qué pasa." };
  const prioridad = PRIORIDADES.includes(d.prioridad as never) ? d.prioridad! : "Media";
  const db = await baseGestion();
  const proyecto = d.gestion_id ? await db.get("SELECT id, empresa_id FROM gestion WHERE id = ?", [d.gestion_id]) : null;
  const { lastID } = await db.run(
    "INSERT INTO tickets (titulo, detalle, gestion_id, empresa_id, clase, prioridad, reporta, correo, correo_ref, limite, creado_por) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [titulo, texto(d.detalle, 8000), proyecto?.id ?? null, proyecto?.empresa_id ?? d.empresa_id ?? null, d.clase && d.clase in CLASES_TICKET ? d.clase : "falla", prioridad, texto(d.reporta), texto(d.correo), d.correo_ref || null, dia(d.limite) ?? limiteDe(prioridad), autor],
  );
  return { id: lastID! };
}

const ROTULO_TICKET: Record<string, string> = { titulo: "título", detalle: "detalle", clase: "clase", prioridad: "prioridad", reporta: "quién reporta", correo: "correo", limite: "fecha límite", gestion_id: "proyecto", empresa_id: "empresa" };

export async function ponerTicket(id: number, d: DatosTicket, autor: string): Promise<Hecho> {
  const db = await baseGestion();
  const antes = await db.get("SELECT * FROM tickets WHERE id = ?", [id]);
  if (!antes) return YA_NO;
  const nuevo: Record<string, unknown> = {};
  if (d.titulo !== undefined) nuevo.titulo = texto(d.titulo, 160);
  if (d.detalle !== undefined) nuevo.detalle = texto(d.detalle, 8000);
  if (d.reporta !== undefined) nuevo.reporta = texto(d.reporta);
  if (d.correo !== undefined) nuevo.correo = texto(d.correo);
  if (d.clase && d.clase in CLASES_TICKET) nuevo.clase = d.clase;
  if (PRIORIDADES.includes(d.prioridad as never)) nuevo.prioridad = d.prioridad;
  if (d.limite !== undefined) nuevo.limite = dia(d.limite);
  if (d.gestion_id !== undefined) nuevo.gestion_id = d.gestion_id || null;
  if (d.empresa_id !== undefined) nuevo.empresa_id = d.empresa_id || null;
  if (nuevo.titulo === "") return { error: "Escribe qué pasa." };
  // La fecha límite la pone la prioridad, mientras nadie la haya cambiado a mano.
  if (nuevo.prioridad && nuevo.prioridad !== antes.prioridad && (nuevo.limite === undefined || nuevo.limite === antes.limite)) nuevo.limite = limiteDe(String(nuevo.prioridad));
  if (d.estado !== undefined) {
    if (!(d.estado in ESTADOS_TICKET)) return { error: "Elige el estado." };
    nuevo.estado = d.estado;
  }
  const cambios = Object.keys(nuevo).filter((c) => (nuevo[c] ?? "") !== (antes[c] ?? ""));
  if (!cambios.length) return;
  await db.run(`UPDATE tickets SET ${cambios.map((c) => `${c} = ?`).join(", ")} WHERE id = ?`, [...cambios.map((c) => nuevo[c]), id]);
  if (cambios.includes("estado")) {
    await db.run("UPDATE tickets SET atendido_en = CASE WHEN estado != 'nuevo' THEN COALESCE(atendido_en, datetime('now')) END, resuelto_en = CASE WHEN estado = 'resuelto' THEN datetime('now') END WHERE id = ?", [id]);
    await anotarTicket(id, `Pasó a «${ESTADOS_TICKET[nuevo.estado as keyof typeof ESTADOS_TICKET]}».`, autor);
  }
  const otros = cambios.filter((c) => c !== "estado").map((c) => ROTULO_TICKET[c]);
  if (otros.length) await anotarTicket(id, `Cambió: ${otros.join(", ")}.`, autor);
}

export async function borrarTicket(id: number): Promise<Hecho> {
  return (await (await baseGestion()).run("DELETE FROM tickets WHERE id = ?", [id])).changes ? undefined : YA_NO;
}
