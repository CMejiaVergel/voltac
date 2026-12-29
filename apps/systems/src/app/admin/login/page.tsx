import * as React from "react";
import { Puerta } from "@voltac/core/panel/Puerta";
import { login } from "./actions";

export default function AdminLoginPage() {
  return (
    <React.Suspense>
      <Puerta entrar={login} logo={{ src: "/Logo_fondo_claro.png", alt: "Voltac", ancho: 94, alto: 56 }} />
    </React.Suspense>
  );
}
