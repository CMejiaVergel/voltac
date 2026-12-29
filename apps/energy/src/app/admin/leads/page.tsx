import { PaginaLeads } from "@voltac/core/panel/paginas/leads";

const TIPOS = ["Sistema conectado a la red", "Sistema híbrido con baterías", "Sistema aislado", "Mantenimiento", "Aún no lo sé"];

export const dynamic = "force-dynamic";

export default function LeadsPage({ searchParams }: { searchParams: Promise<{ id?: string; lead?: string; ver?: string }> }) {
  return <PaginaLeads tipos={TIPOS} searchParams={searchParams} />;
}
