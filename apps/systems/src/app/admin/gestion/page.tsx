import { conPermiso } from "@voltac/core/permiso";
import { empresasCortas } from "@/lib/gestion/clientes";
import { listarProyectos, listarTickets } from "@/lib/gestion/proyectos";
import { Gestion } from "./client";

export const dynamic = "force-dynamic";

export default async function GestionPage({ searchParams }: { searchParams: Promise<{ ver?: string; ticket?: string; nuevo?: string }> }) {
  if (!(await conPermiso("/admin/gestion"))) return null;
  const { ver, ticket, nuevo } = await searchParams;
  const [proyectos, tickets, empresas] = await Promise.all([listarProyectos(), listarTickets(), empresasCortas()]);
  return <Gestion key={`${ver}-${ticket}`} proyectos={proyectos} tickets={tickets} empresas={empresas} ver={ver === "tickets" ? "tickets" : "proyectos"} ticket={Number(ticket) || null} nuevo={!!nuevo} />;
}
