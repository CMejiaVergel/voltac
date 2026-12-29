import { notFound } from "next/navigation";
import { conPermiso } from "@voltac/core/permiso";
import { empresasCortas } from "@/lib/gestion/clientes";
import { leerProyecto } from "@/lib/gestion/proyectos";
import { FichaProyecto } from "./client";

export const dynamic = "force-dynamic";

export default async function ProyectoPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tarea?: string }> }) {
  if (!(await conPermiso("/admin/gestion"))) return null;
  const [datos, empresas, { tarea }] = await Promise.all([leerProyecto(Number((await params).id) || 0), empresasCortas(), searchParams]);
  if (!datos) notFound();
  return <FichaProyecto key={tarea} {...datos} empresas={empresas} abrir={Number(tarea) || null} />;
}
