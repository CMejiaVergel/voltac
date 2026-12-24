"use client";

import * as React from "react";
import type { Foto } from "@/content/imagenes";
import { Retrato } from "../Retrato";
import { mezcla, pedirCuadro } from "../motor/cuadro";
import { fotoViva } from "../motor/foto-viva";
import { traerMapa } from "../motor/gl";

/**
 * La cámara se mueve alrededor de la persona mientras se lee.
 *
 * Con el mapa de profundidad, lo cercano se desplaza más que lo lejano. Cada
 * píxel busca, de adelante hacia atrás, qué punto de la foto le corresponde.
 */
const DIBUJO = `
uniform sampler2D uProf;
uniform vec2 uMov;
uniform float uAcerca;
const float FOCO = 0.6;
const int PASOS = 14;
vec4 pintar(vec2 uv, vec2 px) {
  vec2 mov = uMov + (uv - vec2(0.52, 0.45)) * uAcerca;
  float capa = 1.0, antes = 1.0;
  vec2 q = uv - (capa - FOCO) * mov;
  float d = texture(uProf, q).r, dAntes = d;
  for (int i = 0; i < PASOS; i++) {
    if (d >= capa) break;
    antes = capa;
    dAntes = d;
    capa -= 1.0 / float(PASOS);
    q = uv - (capa - FOCO) * mov;
    d = texture(uProf, q).r;
  }
  float a = d - capa, b = antes - dAntes;
  capa = mix(capa, antes, clamp(a / max(a + b, 0.0001), 0.0, 1.0));
  return vec4(texture(uFoto, uv - (capa - FOCO) * mov).rgb, 1.0);
}`;

export function CamaraViva({ foto, sizes, className }: { foto: Foto; sizes: string; className?: string }) {
  const caja = React.useRef<HTMLDivElement>(null);
  const img = React.useRef<HTMLImageElement>(null);

  React.useEffect(() => {
    const c = caja.current;
    const escena = c?.closest("section");
    if (!c || !escena || !img.current || !foto.prof) return;
    const prof = foto.prof;
    const meta = [0, 0];
    const puntero = [0, 0];
    const alMover = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      meta[0] = (e.clientX / window.innerWidth) * 2 - 1;
      meta[1] = (e.clientY / window.innerHeight) * 2 - 1;
      pedirCuadro();
    };
    escena.addEventListener("pointermove", alMover, { passive: true });
    const quitar = fotoViva({
      escena,
      caja: c,
      img: img.current,
      dibujo: DIBUJO,
      uniformes: ["uMov", "uAcerca"],
      anchoFoto: window.innerWidth < 760 ? 1200 : 1800,
      texturas: async () => ({ uProf: { fuente: await traerMapa(prof), unCanal: true } }),
      paso: (r, _ahora, dt) => {
        const k = 1 - Math.exp(-dt / 160);
        const dx = meta[0] - puntero[0];
        const dy = meta[1] - puntero[1];
        puntero[0] += dx * k;
        puntero[1] += dy * k;
        return {
          valores: {
            uMov: [mezcla(0.026, -0.026, r.avance) - puntero[0] * 0.007, -puntero[1] * 0.005],
            uAcerca: mezcla(-0.02, 0.07, r.avance),
          },
          seguir: Math.abs(dx) + Math.abs(dy) > 0.003,
        };
      },
    });
    return () => {
      quitar();
      escena.removeEventListener("pointermove", alMover);
    };
  }, [foto]);

  return (
    <div ref={caja} className={className}>
      <Retrato foto={foto} refImg={img} sizes={sizes} />
    </div>
  );
}
