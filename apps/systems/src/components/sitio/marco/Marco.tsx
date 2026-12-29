"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

/**
 * El panel conserva el contenedor de siempre. El sitio público trae su propia
 * cabecera, su `<main>` y su pie desde `app/(sitio)/layout.tsx`.
 */
export function Marco({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname.startsWith("/admin")) return <main className="flex-1">{children}</main>;
  return <>{children}</>;
}
