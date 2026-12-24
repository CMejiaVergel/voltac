"use client";

import * as React from "react";
import { FOTOS } from "@/content/imagenes";
import { solucion } from "@/content/portafolio";
import { Retrato } from "../Retrato";
import { mezcla, parte, pedirCuadro } from "../motor/cuadro";
import { fotoViva } from "../motor/foto-viva";
import { ir, seguirEscena } from "../motor/guia";
import { ANGOSTA } from "../motor/modo";
import { Escena } from "./Escena";
import { HojaDeVida } from "./HojaDeVida";
import { Respuesta } from "./Respuesta";
import "./planta.css";

const CLAVE = "planta";
const S = solucion(CLAVE);

/** Dónde está la marca en el tubo, en fracciones de la foto. */
const MARCA = { x: 0.7875, y: 0.545 };

/** Luz que corre por dentro del tubo. El mapa dice hacia dónde y qué tan al centro va cada píxel. */
const DIBUJO = `
uniform sampler2D uMapa;
uniform sampler2D uMascara;
uniform float uCorre;
uniform float uAlerta;
uniform float uPulso;
vec4 pintar(vec2 uv, vec2 px) {
  float m = texture(uMascara, uv).r;
  vec2 c = texture(uMapa, uv).rg;
  if (m < 0.02) return vec4(0.0);
  float ancho = c.g * 2.0 - 1.0;
  float perfil = sqrt(max(0.0, 1.0 - ancho * ancho));
  float x = c.r * 30.0 - uCorre;
  float vetas = ruido(vec2(x * 0.9, c.g * 3.2)) * 0.6 + ruido(vec2(x * 2.6 + 9.0, c.g * 7.0)) * 0.4;
  float golpe = pow(0.5 + 0.5 * sin(x * 1.35 + sin(x * 0.31) * 1.7), 7.0);
  float brillo = (smoothstep(0.46, 0.92, vetas) * 0.62 + golpe * 0.62) * perfil * 0.68;
  vec3 luz = mix(vec3(1.0, 0.70, 0.74), vec3(1.0, 0.92, 0.55), uAlerta) * brillo * 0.72;
  // Con la revisión vencida, el tubo entero pasa a ámbar y late.
  float a = uAlerta * (0.62 + 0.24 * uPulso);
  vec3 tubo = texture(uFoto, uv).rgb;
  float sombra = 0.35 + 0.85 * max(tubo.r, max(tubo.g, tubo.b));
  vec3 ambar = vec3(1.0, 0.56, 0.02) * sombra;
  return vec4((ambar * a + luz) * m, a * m);
}`;

interface Encuadre {
  x: number;
  y: number;
  s: number;
}

/** 10:00 a. m. Una planta de verdad. Se toca una válvula y ahí está todo lo que se sabe de ella. */
export function Planta() {
  const escena = React.useRef<HTMLElement>(null);
  const planta = React.useRef<HTMLDivElement>(null);
  const caja = React.useRef<HTMLDivElement>(null);
  const hilo = React.useRef<HTMLDivElement>(null);
  const img = React.useRef<HTMLImageElement>(null);
  const vencida = React.useRef(false);

  React.useEffect(() => {
    const seccion = escena.current;
    const p = planta.current;
    const etapa = seccion?.querySelector<HTMLElement>(".etapa");
    const demo = seccion?.querySelector<HTMLElement>(".vida");
    if (!seccion || !p || !etapa || !demo || !caja.current || !img.current || !hilo.current) return;
    const angosta = window.matchMedia(ANGOSTA);
    const linea = hilo.current;

    let lejos: Encuadre = { x: 0, y: 0, s: 1 };
    let cerca: Encuadre = lejos;
    const medir = () => {
      const w = etapa.clientWidth;
      const alto = etapa.clientHeight;
      const estilo = getComputedStyle(etapa);
      const h = alto - (parseFloat(estilo.getPropertyValue("--guia")) || 0);
      const W = p.offsetWidth;
      const H = p.offsetHeight;
      const arriba = parseFloat(estilo.getPropertyValue("--cab")) || 72;
      let fx = 0;
      let fy = 0;
      for (let e: HTMLElement | null = demo; e && e !== etapa; e = e.offsetParent as HTMLElement | null) {
        fx += e.offsetLeft;
        fy += e.offsetTop;
      }
      const borde = fx + demo.offsetWidth;
      if (angosta.matches) {
        lejos = { x: w * 0.66 - W * MARCA.x, y: 0, s: 1 };
        const s = 0.88;
        cerca = { s, x: w * 0.6 - W * s * MARCA.x, y: Math.min(0, h * 0.41 - H * s * MARCA.y) };
      } else {
        // Baja un poco: así el nombre y la pregunta quedan sobre cielo limpio.
        lejos = { x: w - W, y: alto * 0.085, s: 1 };
        const s = Math.max(w / W, (alto * 1.6) / H);
        // La marca queda siempre al lado de la ficha, nunca debajo.
        const marca = Math.min(w - 108, Math.max(w * 0.822, borde + 40));
        cerca = {
          s,
          x: Math.min(0, Math.max(w - W * s, marca - W * s * MARCA.x)),
          y: Math.min(0, Math.max(alto - H * s, (arriba + h) / 2 - H * s * 0.59)),
        };
      }
      /* El hilo que une la ficha con el punto del tubo. */
      const mx = cerca.x + W * cerca.s * MARCA.x;
      const my = cerca.y + H * cerca.s * MARCA.y;
      if (angosta.matches) linea.style.cssText = `left:${mx - 1}px;top:${my}px;width:2px;height:${Math.max(0, fy - my)}px`;
      else linea.style.cssText = `left:${borde}px;top:${my - 1}px;width:${Math.max(0, mx - borde)}px;height:2px`;
      pedirCuadro();
    };
    const observador = new ResizeObserver(medir);
    for (const e of [etapa, p, demo]) observador.observe(e);
    medir();
    const quitarCamara = seguirEscena(seccion, (a) => {
      if (!a.visible) return;
      const t = parte(a.paso, 0, 1);
      const s = lejos.s * Math.pow(cerca.s / lejos.s, t);
      p.style.transform = `translate3d(${mezcla(lejos.x, cerca.x, t).toFixed(1)}px, ${mezcla(lejos.y, cerca.y, t).toFixed(1)}px, 0) scale(${s.toFixed(4)})`;
      p.style.setProperty("--iguala", (1 / s).toFixed(4));
    });

    let corre = 0;
    let rojo = 0;
    const quitarTubo = fotoViva({
      escena: seccion,
      caja: caja.current,
      img: img.current,
      luz: "/sitio/tubo/luz.webp",
      dibujo: DIBUJO,
      uniformes: ["uCorre", "uAlerta", "uPulso"],
      texturas: () => ({
        uMapa: { fuente: "/sitio/tubo/mapa.webp" },
        uMascara: { fuente: "/sitio/tubo/mascara.webp", unCanal: true },
      }),
      paso: (a, ahora, dt) => {
        rojo += ((vencida.current ? 1 : 0) - rojo) * (1 - Math.exp(-dt / 220));
        // Con la revisión vencida el flujo sigue, más despacio.
        corre += dt * mezcla(0.0036, 0.0016, rojo);
        return { valores: { uCorre: corre, uAlerta: rojo, uPulso: 0.5 + 0.5 * Math.sin(ahora / 170) }, seguir: a.visible };
      },
    });
    return () => {
      quitarCamara();
      quitarTubo();
      observador.disconnect();
    };
  }, []);

  const alVencer = React.useCallback((v: boolean) => {
    vencida.current = v;
    if (escena.current) escena.current.dataset.vencida = v ? "si" : "no";
    pedirCuadro();
  }, []);

  return (
    <Escena ref={escena} id={CLAVE} className="planta" tintas="oscura oscura oscura">
      <div ref={planta} className="planta__obra" data-mueve>
        <Retrato foto={FOTOS.tubo} refImg={img} sizes="(max-aspect-ratio: 11/10) 380vw, 115vw" className="planta__foto" />
        <div ref={caja} className="planta__tubo" aria-hidden="true" />
        <button
          type="button"
          className="planta__marca"
          style={{ left: `${MARCA.x * 100}%`, top: `${MARCA.y * 100}%` }}
          onClick={() => ir({ escena: CLAVE, k: 1 })}
        >
          <span className="planta__onda" aria-hidden="true" />
          V-204
        </button>
      </div>
      <div className="planta__cielo" aria-hidden="true" />
      <div className="planta__velo" data-en="1" data-cel="1" aria-hidden="true" />
      <div className="planta__velo planta__velo--todo" data-en="" data-cel="2" aria-hidden="true" />
      <h2 className="planta__pregunta" data-en="0" data-desde="0">
        {S.shortQuestion}
      </h2>
      <div ref={hilo} className="planta__hilo" data-en="1" data-cel="1" aria-hidden="true" />
      <Respuesta clave={CLAVE} demo={<HojaDeVida alVencer={alVencer} />} />
    </Escena>
  );
}
