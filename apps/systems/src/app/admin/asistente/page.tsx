import { conPermiso } from "@voltac/core/permiso";
import { charlas, estadoAsistente, leerCharla } from "@/lib/asistente/base";
import { Asistente } from "./client";

export const dynamic = "force-dynamic";

export default async function AsistentePage({ searchParams }: { searchParams: Promise<{ charla?: string }> }) {
  const quien = await conPermiso("/admin/asistente");
  if (!quien) return null;
  const id = Number((await searchParams).charla) || 0;
  const [lista, estado, turnos] = await Promise.all([charlas(), estadoAsistente(), id ? leerCharla(id) : []]);
  return <Asistente key={id} charla={lista.some((c) => c.id === id) ? id : null} inicial={{ charlas: lista, estado, turnos }} nombre={quien.nombre.split(" ")[0]} />;
}
