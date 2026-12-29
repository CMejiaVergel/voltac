import { notFound } from "next/navigation";
import { conPermiso } from "@voltac/core/permiso";
import { puedeAcceder } from "@voltac/core/roles";
import { correosDeEmpresa } from "@/lib/bandeja/citas";
import { leerEmpresa } from "@/lib/gestion/clientes";
import { FichaEmpresa } from "./client";

export const dynamic = "force-dynamic";

export default async function EmpresaPage({ params }: { params: Promise<{ id: string }> }) {
  const quien = await conPermiso("/admin/clientes");
  if (!quien) return null;
  const cuentas = puedeAcceder(quien.rol, "/admin/accounting");
  const datos = await leerEmpresa(Number((await params).id) || 0, cuentas);
  if (!datos) notFound();
  const proyectos = puedeAcceder(quien.rol, "/admin/gestion");
  return <FichaEmpresa {...datos} correos={await correosDeEmpresa(datos.empresa.id, quien.usuario, quien.rol)} cuentas={cuentas} gestiona={proyectos} />;
}
