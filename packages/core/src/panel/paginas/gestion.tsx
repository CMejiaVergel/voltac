import { conPermiso } from "@voltac/core/permiso";
import { empresasCortas } from "@voltac/core/gestion/clientes";
import { listarProyectos, listarTickets } from "@voltac/core/gestion/proyectos";
import { Gestion } from "@voltac/core/gestion/ui/Gestion";

export default async function GestionPage({ searchParams }: { searchParams: Promise<{ ver?: string; ticket?: string; nuevo?: string; lead?: string; estudio?: string }> }) {
  if (!(await conPermiso("/admin/gestion"))) return null;
  const { ver, ticket, nuevo, lead, estudio } = await searchParams;
  const [proyectos, tickets, empresas] = await Promise.all([listarProyectos(), listarTickets(), empresasCortas()]);
  return <Gestion key={`${ver}-${ticket}`} proyectos={proyectos} tickets={tickets} empresas={empresas} ver={ver === "tickets" ? "tickets" : "proyectos"} ticket={Number(ticket) || null} nuevo={!!nuevo} lead={Number(lead) || null} estudio={Number(estudio) || null} />;
}
