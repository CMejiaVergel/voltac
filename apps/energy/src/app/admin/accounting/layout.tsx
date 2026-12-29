import type { ReactNode } from "react";
import AccountingLayout from "@voltac/core/accounting/ui/layout";

/** Lo contable que tiene fecha sale en el calendario general del panel. */
const SIN = ["/admin/accounting/calendario"];

export default function Layout({ children }: { children: ReactNode }) {
  return <AccountingLayout sin={SIN}>{children}</AccountingLayout>;
}
