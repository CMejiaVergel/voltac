"use client";

import * as React from "react";
import { FOTOS } from "@/content/imagenes";
import { solucion } from "@/content/portafolio";
import { Retrato } from "../Retrato";
import { mezcla, parte, tramo } from "../motor/cuadro";
import { fotoViva } from "../motor/foto-viva";
import { seguirEscena } from "../motor/guia";
import { ANGOSTA } from "../motor/modo";
import { altoEnRenglones, dibujarPlantilla } from "../motor/plantilla";
import { fotoAPlano, type Cuadrilatero } from "../motor/plano";
import { Escena } from "./Escena";
import { VistaTools } from "../vistazos/VistaTools";
import { Modulo } from "./Modulo";
import "./herramientas.css";

const CLAVE = "herramientas";
const PREGUNTA = solucion(CLAVE).question;

/**
 * Dónde se pinta la pregunta, en fracciones de la foto: en el piso limpio, de
 * frente a quien lee y por debajo de las sombras. Más arriba se cruzaría con ellas.
 */
const ANCHA = {
  esquinas: [[0.044, 0.7015], [0.932, 0.7015], [0.936, 0.7565], [0.04, 0.7565]] as Cuadrilatero,
  proporcion: 15.8,
  alto: 210,
  ancha: true,
  renglones: [PREGUNTA],
  /** Hasta dónde llega lo que hay que ver antes de la guía. */
  piso: 0.757,
};
const PARADA = {
  esquinas: [[0.296, 0.705], [0.724, 0.705], [0.732, 0.902], [0.288, 0.902]] as Cuadrilatero,
  proporcion: 2.13,
  alto: 760,
  renglones: ["¿Quién", "tiene la", "herramienta?"],
  piso: 0.9,
};

const DIBUJO = `
uniform sampler2D uFrase;
uniform mat3 uPlano;
uniform float uPinta;
uniform float uLineas;
uniform float uProp;
vec4 pintar(vec2 uv, vec2 px) {
  vec3 q = uPlano * vec3(uv, 1.0);
  vec2 t = q.xy / q.z;
  // La letra nítida y, de las versiones reducidas de la misma plantilla, el halo del aerosol.
  float letra = texture(uFrase, t).r;
  float halo = (textureLod(uFrase, t, 3.4).r + textureLod(uFrase, t, 4.6).r) * 0.5;
  if (q.z < 0.0 || t.x < 0.0 || t.x > 1.0 || t.y < 0.0 || t.y > 1.0) return vec4(0.0);
  // El aerosol recorre cada renglón de izquierda a derecha.
  float linea = floor(clamp(t.y, 0.0, 0.999) * uLineas);
  float mano = uPinta * (ceil(uLineas - 0.4) + 0.35) - min(linea, ceil(uLineas - 0.4) - 1.0) - t.x;
  vec2 g = t * vec2(uProp, 1.0) * 4.32 / uLineas;
  float n1 = ruido(g * 210.0 / 4.32);
  float n2 = ruido(g * 46.0 / 4.32 + 7.0);
  float n3 = azar(floor(g * 520.0 / 4.32));
  float seco = smoothstep(0.0, 0.16, mano + (n2 - 0.5) * 0.10);
  float cuerpo = smoothstep(0.34, 0.6, letra + (n1 - 0.5) * 0.2) * (0.9 + 0.1 * n2);
  float niebla = halo * (0.08 + 0.12 * step(0.80, n3)) * (1.0 - cuerpo);
  float cubre = (cuerpo + niebla) * seco;
  // Nube fresca justo donde va la boquilla.
  float boquilla = exp(-pow((mano - 0.03) * 13.0, 2.0)) * halo * 0.55 * (0.4 + 0.6 * n3) * step(0.0005, uPinta) * step(uPinta, 0.9995);
  cubre = clamp(cubre + boquilla, 0.0, 0.97);
  // La pintura toma la luz del piso: donde hay sombra, se oscurece con él.
  float piso = dot(texture(uFoto, uv).rgb, vec3(0.299, 0.587, 0.114));
  float luz = smoothstep(0.16, 0.74, piso);
  vec3 tinta = mix(vec3(0.30, 0.05, 0.04), vec3(0.76, 0.125, 0.03), luz) * (0.95 + 0.08 * n1);
  return vec4(tinta * cubre, cubre);
}`;

const PINTA_MS = 1500;

/** 7:00 a. m. Alguien pregunta en el piso de la obra y la respuesta está un poco más abajo. */
export function Herramientas() {
  const escena = React.useRef<HTMLElement>(null);
  const obra = React.useRef<HTMLDivElement>(null);
  const piso = React.useRef<HTMLDivElement>(null);
  const img = React.useRef<HTMLImageElement>(null);

  React.useEffect(() => {
    const seccion = escena.current;
    const plano = obra.current;
    const etapa = seccion?.querySelector<HTMLElement>(".etapa");
    const respuesta = seccion?.querySelector(".modulo");
    if (!seccion || !plano || !etapa || !respuesta || !piso.current || !img.current) return;
    const angosta = window.matchMedia(ANGOSTA);
    const letrero = () => (angosta.matches ? PARADA : ANCHA);

    /* La cámara baja por la losa: de la cuadrilla y la pregunta al concreto limpio. */
    let arriba = 0;
    let abajo = 0;
    /** Dónde empieza la pregunta dentro de la foto, y en cuánto trecho se borra. */
    let letra = 0;
    let trecho = 70;
    let cabecera = 0;
    const medir = () => {
      const alto = plano.offsetHeight;
      const guia = parseFloat(getComputedStyle(etapa).getPropertyValue("--guia")) || 0;
      const { esquinas, piso } = letrero();
      arriba = Math.min(0, etapa.clientHeight - guia - 10 - piso * alto);
      abajo = -(piso + 0.03) * alto;
      letra = esquinas[0][1] * alto;
      trecho = Math.max(70, (esquinas[2][1] - esquinas[0][1]) * alto * 0.7);
      cabecera = parseFloat(getComputedStyle(respuesta).top) || 0;
    };
    const observador = new ResizeObserver(medir);
    observador.observe(etapa);
    observador.observe(plano);
    medir();
    const quitarCamara = seguirEscena(seccion, (a) => {
      if (!a.visible) return;
      const y = mezcla(arriba, abajo, parte(a.paso, 0, 1));
      plano.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
      // La pregunta se borra al llegar arriba, antes de cruzarse con el logo. El titular y
      // la pantalla entran cuando ya pasó: así nunca se lee una cosa sobre otra.
      plano.style.setProperty("--queda", tramo(y + letra, cabecera, cabecera + trecho).toFixed(3));
    });

    let modo = letrero();
    let matriz = fotoAPlano(modo.esquinas);
    let pinta = 0;
    const quitarPintura = fotoViva({
      escena: seccion,
      caja: piso.current,
      img: img.current,
      luz: "/sitio/losa/luz.webp",
      dibujo: DIBUJO,
      uniformes: ["uPlano", "uPinta", "uLineas", "uProp"],
      texturas: () => {
        modo = letrero();
        matriz = fotoAPlano(modo.esquinas);
        const familia = getComputedStyle(plano).fontFamily.split(",")[0];
        return { uFrase: { fuente: dibujarPlantilla({ ...modo, familia }), unCanal: true, mipmap: true } };
      },
      paso: (a, _ahora, dt) => {
        // Empieza cuando la losa ya casi llena la pantalla y no depende de nadie más.
        if (a.paso > -0.42) pinta = Math.min(1, pinta + dt / PINTA_MS);
        return {
          valores: { uPlano: matriz, uPinta: pinta, uLineas: altoEnRenglones(modo.renglones), uProp: modo.proporcion },
          seguir: pinta < 1,
        };
      },
      alCambiar: (viva) => {
        seccion.dataset.viva = viva ? "si" : "no";
      },
    });
    return () => {
      quitarCamara();
      quitarPintura();
      observador.disconnect();
    };
  }, []);

  return (
    <Escena ref={escena} id={CLAVE} className="losa" tintas="clara oscura">
      <div ref={obra} className="losa__obra" data-mueve>
        <Retrato foto={FOTOS.losa} refImg={img} sizes="(max-aspect-ratio: 11/10) 205vw, 100vw" className="losa__foto" />
        <div ref={piso} className="losa__piso" aria-hidden="true" />
        <h2 className="losa__pregunta">{PREGUNTA}</h2>
      </div>
      <Modulo clave={CLAVE} en={1} titular={0.7} desde={0.6} ventana={(paso) => <VistaTools paso={paso} tactil />} />
    </Escena>
  );
}
