import * as React from "react";
import { cotizacionesPorLead, type CotizacionDeLead } from "@voltac/core/accounting/leads";
import { asistenteDisponible } from "@voltac/core/ia-assistant/cliente";
import { alcanzaMarca, puedeAcceder } from "@voltac/core/roles";
import { sesionActual } from "@voltac/core/sesion";
import { listarUsuarios } from "@voltac/core/usuarios";
import { getDB } from "@/lib/db";
import LeadsClient from "./LeadsClient";
import type { Lead, Nota } from "./comun";

export const dynamic = "force-dynamic";

export default async function LeadsPage({ searchParams }: { searchParams: Promise<{ id?: string; lead?: string; ver?: string }> }) {
  const { id, lead, ver = "" } = await searchParams;
  const sesion = await sesionActual();
  // La contabilidad no es de todos los que atienden leads: a ellos ni se les muestra.
  const cotiza = !!sesion && puedeAcceder(sesion.rol, "/admin/accounting/cotizaciones");

  const db = await getDB();
  const [leads, notas, usuarios, cotizaciones] = await Promise.all([
    db.all("SELECT * FROM quotes WHERE isDeleted = 0 OR isDeleted IS NULL ORDER BY id DESC"),
    db.all<(Nota & { quoteId: number })[]>("SELECT * FROM notes ORDER BY id DESC"),
    listarUsuarios(),
    cotiza ? cotizacionesPorLead("systems") : ({} as Record<number, CotizacionDeLead[]>),
  ]);
  const suyas: Record<number, Nota[]> = {};
  for (const n of notas) (suyas[n.quoteId] ??= []).push(n);

  return (
    <LeadsClient
      leads={leads.map((l) => ({ ...l, notes: suyas[l.id] ?? [], cotizaciones: cotizaciones[l.id] ?? [] }) as Lead)}
      personas={usuarios.filter((u) => u.activo && alcanzaMarca(u.marca, "systems") && puedeAcceder(u.rol, "/admin/leads")).map((u) => u.nombre)}
      cotiza={cotiza}
      abrir={Number(lead ?? id) || null}
      ver={ver}
      /* Se resuelve en el servidor porque depende del entorno de la aplicación, no del navegador.
         Sin línea configurada el bloque de WhatsApp no se pinta: un botón que solo puede fallar
         es peor que ninguno. */
      whatsappActivo={asistenteDisponible()}
    />
  );
}
