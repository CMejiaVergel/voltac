"use client";

import type * as React from "react";
import { Panel as Armazon } from "@voltac/core/panel/Panel";
import { MENU } from "./menu";

/** El panel del núcleo con el menú y los logos de Voltac Energy. */
export function Panel(p: { logout: () => Promise<void>; children: React.ReactNode }) {
  return <Armazon marca="energy" menu={MENU} logo={{ src: "/logo_horizontal_fondo_oscuro.png", ancho: 176, alto: 44 }} isotipo={{ src: "/isotipo_fondo_oscuro.png", ancho: 36, alto: 27 }} {...p} />;
}
