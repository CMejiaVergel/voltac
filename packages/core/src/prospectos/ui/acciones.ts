"use server";

import { revalidatePath } from "next/cache";
import { clienteDelLead, pasarCotizaciones } from "@voltac/core/accounting/leads";
import { confirmarAccionSensible } from "@voltac/core/confirmar";
import { mismoContacto } from "@voltac/core/contacto";
import { diaDe, esDia, verDia } from "@voltac/core/fechas";
import { SIN_PERMISO, conPermiso, type Persona } from "@voltac/core/permiso";
import { anotarEnLead, ponerEnEtapa } from "@voltac/core/prospectos";
import { ESTADOS, ESTADO_AL_ENTRAR, ETAPAS, MOTIVOS, PRIORIDADES, cerrada, etapaDe } from "@voltac/core/prospectos/etapas";
import { budgetLabel } from "@voltac/core/prospectos/presupuestos";
import { currentVertical } from "@voltac/core/vertical";
import { getDB } from "@voltac/core/db";

export interface Respuesta {
  error?: string;
  id?: number;
  /** Ya hay una ficha con ese teléfono o ese correo. */
  repetido?: { id: number; fullName: string; stage: string };
}

/** Comprueba quién llama, hace lo suyo y refresca la pantalla. Si algo falla, lo dice con palabras. */
async function comoPersona(trabajo: (quien: Persona) => Promise<Respuesta | void>, ruta = "/admin/leads"): Promise<Respuesta> {
  try {
    const persona = await conPermiso(ruta);
    if (!persona) return { error: SIN_PERMISO };
    const respuesta = (await trabajo(persona)) ?? {};
    revalidatePath("/admin/leads");
    return respuesta;
  } catch (error) {
    console.error(error);
    return { error: "No se pudo guardar. Intenta de nuevo." };
  }
}

const VIGENTE = "(isDeleted = 0 OR isDeleted IS NULL)";
const NO_ESTA: Respuesta = { error: "Ese lead ya no está. Puede que alguien lo haya pasado a la papelera." };

const leer = async (id: number) => (await getDB()).get(`SELECT * FROM quotes WHERE id = ? AND ${VIGENTE}`, [id]);

/** Lo pasa a otra etapa. Para darlo por perdido hay que decir por qué. */
export async function moverEtapa(id: number, etapa: string, { motivo, seguimiento }: { motivo?: string; seguimiento?: string } = {}): Promise<Respuesta> {
  return comoPersona(async ({ nombre }) => {
    if (!ETAPAS.includes(etapa)) return { error: "Esa etapa no existe." };
    const perdido = etapa === "Perdido";
    if (perdido && !MOTIVOS.includes(motivo ?? "")) return { error: "Elige por qué se perdió." };
    if (seguimiento && !esDia(seguimiento)) return { error: "Esa fecha no es válida." };
    const lead = await leer(id);
    if (!lead) return NO_ESTA;

    await ponerEnEtapa(id, etapa, { motivo: perdido ? motivo : undefined, seguimiento });
    const detalle = perdido
      ? ` Motivo: ${motivo!.toLowerCase()}.`
      : seguimiento && !cerrada(etapa)
        ? ` ${etapa === "Reunión Agendada" ? "Reunión" : "Seguimiento"}: ${verDia(seguimiento)}.`
        : "";
    await anotarEnLead(id, `Pasó de «${etapaDe(lead.stage)}» a «${etapa}».${detalle}`, nombre);
  });
}

const CAMPOS: Record<string, string> = {
  fullName: "Nombre",
  company: "Empresa",
  phone: "Teléfono",
  email: "Correo",
  projectType: "Tipo",
  budget: "Presupuesto",
  priority: "Prioridad",
  assignedTo: "Responsable",
  status: "Estado",
  followUpDate: "Seguimiento",
  consumption: "Consumo al mes (kWh)",
  installType: "Dónde se instala",
  objective: "Qué busca",
  gridType: "Acometida",
  location: "Municipio",
  address: "Dirección",
};

type Datos = Record<string, unknown>;

const limpio = (valor: unknown) => String(valor ?? "").trim();

function revisar(d: Datos): string | undefined {
  if (limpio(d.fullName).length < 2) return "Escribe el nombre.";
  if (!limpio(d.phone) && !limpio(d.email)) return "Deja al menos un teléfono o un correo: sin eso no hay cómo contactarlo.";
  if (limpio(d.email) && !/^\S+@\S+\.\S+$/.test(limpio(d.email))) return "El correo no está bien escrito.";
  if (limpio(d.phone) && limpio(d.phone).replace(/\D/g, "").length < 7) return "Ese teléfono está incompleto.";
  if (limpio(d.consumption) && !(Number(d.consumption) > 0)) return "El consumo se escribe en kWh, solo con números.";
  if (limpio(d.priority) && !PRIORIDADES.includes(limpio(d.priority))) return "Elige la prioridad.";
  if (limpio(d.followUpDate) && !esDia(d.followUpDate)) return "Esa fecha no es válida.";
  return undefined;
}

/** Guarda los datos de la ficha y deja en el historial qué cambió. */
export async function guardarLead(id: number, datos: Datos): Promise<Respuesta> {
  return comoPersona(async ({ nombre }) => {
    const lead = await leer(id);
    if (!lead) return NO_ESTA;
    const error = revisar({ ...lead, email: lead.email?.includes("@") ? lead.email : "", ...datos });
    if (error) return { error };
    if (datos.status !== undefined && !ESTADOS.includes(limpio(datos.status))) return { error: "Elige el estado." };

    const cambios = Object.keys(CAMPOS).filter((c) => datos[c] !== undefined && limpio(datos[c]) !== limpio(lead[c]).slice(0, c === "followUpDate" ? 10 : undefined));
    if (!cambios.length) return;
    const db = await getDB();
    await db.run(`UPDATE quotes SET ${cambios.map((c) => `${c} = ?`).join(", ")} WHERE id = ?`, [
      // La tabla exige un correo: vacío, no nulo.
      ...cambios.map((c) => limpio(datos[c]) || (c === "email" ? "" : null)),
      id,
    ]);
    const ver = (campo: string, valor: unknown) =>
      (campo === "followUpDate" ? (esDia(valor) ? verDia(valor) : "") : campo === "budget" ? budgetLabel(limpio(valor)) : limpio(valor)) || "sin dato";
    await anotarEnLead(id, cambios.map((c) => `${CAMPOS[c]}: ${ver(c, lead[c])} → ${ver(c, datos[c])}`).join("\n"), nombre);
  });
}

export async function anotar(id: number, texto: string): Promise<Respuesta> {
  return comoPersona(async ({ nombre }) => {
    if (!limpio(texto)) return { error: "Escribe la nota." };
    if (!(await leer(id))) return NO_ESTA;
    await anotarEnLead(id, limpio(texto), nombre, false);
  });
}

/** Registra a alguien que llegó por fuera de la página. Si ya hay una ficha suya, lo dice antes. */
export async function crearLead(datos: Datos, aunqueSeRepita = false): Promise<Respuesta> {
  return comoPersona(async ({ nombre }) => {
    const error = revisar(datos);
    if (error) return { error };
    const etapa = ETAPAS.includes(limpio(datos.stage)) && !cerrada(limpio(datos.stage)) ? limpio(datos.stage) : ETAPAS[0];
    const db = await getDB();
    if (!aunqueSeRepita) {
      const hay = await db.all(`SELECT id, fullName, phone, email, stage FROM quotes WHERE ${VIGENTE} ORDER BY id DESC`);
      const suyo = hay.find((l) => mismoContacto(l, datos));
      if (suyo) return { repetido: { id: suyo.id, fullName: suyo.fullName, stage: etapaDe(suyo.stage) } };
    }
    const { lastID } = await db.run(
      `INSERT INTO quotes (modality, fullName, phone, email, company, projectType, requirement, priority, assignedTo, followUpDate, stage, status, source, consumption, installType, location, address)
       VALUES ('manual', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        limpio(datos.fullName),
        limpio(datos.phone),
        limpio(datos.email),
        limpio(datos.company) || null,
        limpio(datos.projectType) || null,
        limpio(datos.requirement) || null,
        limpio(datos.priority) || "Media",
        limpio(datos.assignedTo) || null,
        limpio(datos.followUpDate) || null,
        etapa,
        ESTADO_AL_ENTRAR[etapa],
        limpio(datos.source) || "Manual",
        Number(datos.consumption) || null,
        limpio(datos.installType) || null,
        limpio(datos.location) || null,
        limpio(datos.address) || null,
      ],
    );
    await anotarEnLead(lastID!, "Registrado a mano.", nombre);
    if (limpio(datos.note)) await anotarEnLead(lastID!, limpio(datos.note), nombre, false);
    return { id: lastID };
  });
}

/**
 * Deja una sola ficha de quien escribió dos veces.
 *
 * El historial, las tareas y las cotizaciones de la otra pasan a esta, y lo que le faltaba se
 * completa. La otra va a la papelera, por si se unió por error.
 */
export async function unirLeads(id: number, otro: number): Promise<Respuesta> {
  return comoPersona(async ({ nombre }) => {
    const [queda, sobra] = await Promise.all([leer(id), leer(otro)]);
    if (!queda || !sobra || id === otro) return NO_ESTA;
    const db = await getDB();
    await pasarCotizaciones(currentVertical(), otro, id);
    await db.run("UPDATE notes SET quoteId = ? WHERE quoteId = ?", [id, otro]);
    await db.run("UPDATE tareas SET quoteId = ? WHERE quoteId = ?", [id, otro]);
    const faltan = ["consumption", "installType", "objective", "gridType", "location", "address", "filePath", "company", "phone", "projectType", "budget", "assignedTo", "followUpDate"].filter((c) => !limpio(queda[c]) && limpio(sobra[c]));
    if (!queda.email?.includes("@") && sobra.email?.includes("@")) faltan.push("email");
    if (faltan.length) await db.run(`UPDATE quotes SET ${faltan.map((c) => `${c} = ?`).join(", ")} WHERE id = ?`, [...faltan.map((c) => sobra[c]), id]);
    await db.run("UPDATE quotes SET isDeleted = 1 WHERE id = ?", [otro]);
    const dijo = limpio(sobra.requirement) || limpio(sobra.message);
    await anotarEnLead(id, `Se unió con el lead #${otro}, que llegó el ${verDia(diaDe(sobra.createdAt))}.${dijo ? `\nDecía: «${dijo}»` : ""}`, nombre);
  });
}

/** El cliente de contabilidad que le corresponde, para cotizarle. */
export async function prepararCotizacion(id: number): Promise<Respuesta> {
  return comoPersona(async () => {
    const lead = await leer(id);
    return lead ? { id: await clienteDelLead(lead) } : NO_ESTA;
  }, "/admin/accounting/cotizaciones");
}

/* ── Papelera ────────────────────────────────────────────────────────── */

const enteros = (ids: unknown) => (Array.isArray(ids) ? ids : []).map(Number).filter(Number.isInteger);
const huecos = (ids: number[]) => ids.map(() => "?").join(",");
const cuantos = (ids: number[]) => (ids.length === 1 ? "1 lead" : `${ids.length} leads`);

export async function archivarLeads(crudos: number[], clave: string): Promise<Respuesta> {
  return comoPersona(async () => {
    const ids = enteros(crudos);
    if (!ids.length) return { error: "Elige al menos un lead." };
    const confirmacion = await confirmarAccionSensible(clave, "leads_archivados", cuantos(ids));
    if (!confirmacion.ok) return { error: confirmacion.error };
    await (await getDB()).run(`UPDATE quotes SET isDeleted = 1 WHERE id IN (${huecos(ids)})`, ids);
  });
}

export async function restaurarLeads(crudos: number[]): Promise<Respuesta> {
  return comoPersona(async ({ nombre }) => {
    const ids = enteros(crudos);
    if (!ids.length) return { error: "Elige al menos un lead." };
    await (await getDB()).run(`UPDATE quotes SET isDeleted = 0 WHERE id IN (${huecos(ids)})`, ids);
    for (const id of ids) await anotarEnLead(id, "Recuperado de la papelera.", nombre);
    revalidatePath("/admin/configuracion");
  }, "/admin/configuracion");
}

/** Lo borra del todo, con sus notas y sus tareas: también es lo que se hace si alguien pide que se eliminen sus datos. */
export async function borrarLeads(crudos: number[], clave: string): Promise<Respuesta> {
  return comoPersona(async () => {
    const ids = enteros(crudos);
    if (!ids.length) return { error: "Elige al menos un lead." };
    const confirmacion = await confirmarAccionSensible(clave, "leads_eliminados_definitivamente", cuantos(ids));
    if (!confirmacion.ok) return { error: confirmacion.error };
    const db = await getDB();
    // Solo lo que ya está en la papelera: nadie borra de un tirón un lead vigente.
    const suyos = (await db.all(`SELECT id FROM quotes WHERE isDeleted = 1 AND id IN (${huecos(ids)})`, ids)).map((l) => l.id as number);
    if (!suyos.length) return { error: "Esos leads ya no están en la papelera." };
    await db.run(`DELETE FROM notes WHERE quoteId IN (${huecos(suyos)})`, suyos);
    await db.run(`DELETE FROM tareas WHERE quoteId IN (${huecos(suyos)})`, suyos);
    await db.run(`DELETE FROM quotes WHERE id IN (${huecos(suyos)})`, suyos);
    revalidatePath("/admin/configuracion");
  }, "/admin/configuracion");
}
