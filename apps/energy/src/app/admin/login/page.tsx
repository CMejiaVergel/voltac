import * as React from "react";
import { Puerta } from "@voltac/core/panel/Puerta";
import { login } from "./actions";

export default function AdminLoginPage() {
  return (
    <React.Suspense>
      <Puerta entrar={login} logo={{ src: "/logo_horizontal_fondo_claro.png", alt: "Voltac Energy", ancho: 200, alto: 50 }} />
    </React.Suspense>
  );
}
