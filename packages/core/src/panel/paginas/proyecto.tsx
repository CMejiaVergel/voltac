import { notFound } from "next/navigation";
import { conPermiso } from "@voltac/core/permiso";
import { puedeAcceder } from "@voltac/core/roles";
import { esSolar } from "@voltac/core/gestion/comun";
import { empresasCortas } from "@voltac/core/gestion/clientes";
import { leerProyecto } from "@voltac/core/gestion/proyectos";
import { FichaProyecto } from "@voltac/core/gestion/ui/FichaProyecto";

export default async function ProyectoPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tarea?: string; ver?: string }> }) {
  const quien = await conPermiso("/admin/gestion");
  if (!quien) return null;
  const [datos, empresas, { tarea, ver }] = await Promise.all([leerProyecto(Number((await params).id) || 0), empresasCortas(), searchParams]);
  if (!datos) notFound();
  // Aparte: Systems no usa las tablas de las instalaciones.
  const solar = esSolar(datos.proyecto.tipo) ? await (await import("@voltac/core/gestion/solar/datos")).leerSolar(datos.proyecto.id, puedeAcceder(quien.rol, "/admin/accounting/cotizaciones")) : null;
  return <FichaProyecto key={`${tarea}-${ver}`} {...datos} empresas={empresas} abrir={Number(tarea) || null} solar={solar} ver={ver} />;
}
