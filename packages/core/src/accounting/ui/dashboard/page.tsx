import { redirect } from "next/navigation";

/** Mostraba lo mismo que el Resumen y repartía mal los meses. Queda por si alguien guardó el enlace. */
export default function DashboardContable() {
  redirect("/admin/accounting");
}
