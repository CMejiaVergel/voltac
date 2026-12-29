import { listarEmpresas } from "@voltac/core/gestion/clientes";
import { conPermiso } from "@voltac/core/permiso";
import { puedeAcceder } from "@voltac/core/roles";
import { Empresas } from "@voltac/core/gestion/ui/Clientes";

export default async function ClientesPage() {
  const quien = await conPermiso("/admin/clientes");
  if (!quien) return null;
  const empresas = await listarEmpresas();
  const cuentas = puedeAcceder(quien.rol, "/admin/accounting");
  return <Empresas empresas={cuentas ? empresas : empresas.map((e) => ({ ...e, saldos: [] }))} />;
}
