import { getDB } from "../db";
import { currentVertical } from "../vertical";
import { mismoContacto } from "../contacto";
import { estadoCotizacion } from "./comun";
import { anotar, enTransaccion } from "./servidor";

/** El puente entre un lead y la contabilidad: su cliente y sus cotizaciones. */

export interface CotizacionDeLead {
  id: number;
  number: string;
  status: string;
  total: number;
  currency: string;
}

/** Las cotizaciones que salieron de cada lead de esta marca. */
export async function cotizacionesPorLead(marca: string): Promise<Record<number, CotizacionDeLead[]>> {
  const filas = await (await getDB()).all(
    "SELECT id, number, status, expiry_date, total, currency, lead_ref FROM acc_quotes WHERE lead_ref LIKE ? AND status != 'Anulada' ORDER BY id DESC",
    [`${marca}:%`],
  );
  const por: Record<number, CotizacionDeLead[]> = {};
  for (const { lead_ref, expiry_date, ...q } of filas) {
    (por[Number(lead_ref.split(":")[1])] ??= []).push({ ...q, status: estadoCotizacion({ status: q.status, expiry_date }) });
  }
  return por;
}

const llano = (texto: unknown) => String(texto ?? "").trim().toLowerCase();

/**
 * El cliente que le corresponde a un lead: el que ya existe o uno nuevo con sus datos.
 *
 * Se busca antes de crear porque quien vuelve a escribir suele ser cliente, y dos fichas de la
 * misma empresa parten en dos lo que debe.
 */
export async function clienteDelLead(lead: { fullName: string; company?: string | null; email?: string | null; phone?: string | null }): Promise<number> {
  const nombre = llano(lead.company) ? String(lead.company).trim() : lead.fullName.trim();
  const correo = lead.email?.includes("@") ? lead.email.trim() : "";
  const { id, nuevo } = await enTransaccion(async (db) => {
    const clientes = await db.all("SELECT id, name, email, phone FROM acc_clients WHERE is_active = 1");
    const suyo = clientes.find((c) => mismoContacto(c, lead)) ?? clientes.find((c) => llano(c.name) === llano(nombre));
    if (suyo) return { id: suyo.id as number, nuevo: false };
    const { lastID } = await db.run("INSERT INTO acc_clients (name, email, phone, notes, marca) VALUES (?, ?, ?, ?, ?)", [
      nombre,
      correo,
      lead.phone?.trim() ?? "",
      nombre === lead.fullName.trim() ? "" : `Contacto: ${lead.fullName.trim()}`,
      currentVertical(),
    ]);
    return { id: lastID as number, nuevo: true };
  });
  if (nuevo) await anotar("cliente_creado", `${nombre}, desde un lead`);
  return id;
}

/** Las cotizaciones de una ficha repetida pasan a la que queda. */
export async function pasarCotizaciones(marca: string, de: number, a: number): Promise<void> {
  await enTransaccion((db) => db.run("UPDATE acc_quotes SET lead_ref = ? WHERE lead_ref = ?", [`${marca}:${a}`, `${marca}:${de}`]));
}
