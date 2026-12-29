"use client";

import type * as React from "react";
import { Panel as Armazon } from "@voltac/core/panel/Panel";
import { MENU } from "./menu";

/** El panel del núcleo con el menú y los logos de Voltac Systems. */
export function Panel(p: { logout: () => Promise<void>; children: React.ReactNode }) {
  return <Armazon marca="systems" menu={MENU} logo={{ src: "/Logo_fondo_oscuro.png", ancho: 87, alto: 52 }} isotipo={{ src: "/isotipo_fondo_oscuro.png", ancho: 36, alto: 27 }} {...p} />;
}
