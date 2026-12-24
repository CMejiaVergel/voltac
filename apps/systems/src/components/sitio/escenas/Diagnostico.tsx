"use client";

import * as React from "react";
import Link from "next/link";
import { FOTOS } from "@/content/imagenes";
import { SERVICES } from "@/content/services";
import { Retrato } from "../Retrato";
import { Rotulo } from "../Rotulo";
import { mezcla, parte } from "../motor/cuadro";
import { fotoViva } from "../motor/foto-viva";
import { fotoAPlano, type Cuadrilatero } from "../motor/plano";
import "./diagnostico.css";

const SERVICIO = SERVICES.find((s) => s.slug === "diagnostico-consultoria-formacion")!;

/**
 * Dónde se pinta la frase, medido sobre el piso de la foto. Va paralela al borde
 * de la losa, igual que la fila de ingenieros.
 */
const ACOSTADO = {
  esquinas: [[0.1594, 0.5983], [0.7656, 0.4836], [0.9212, 0.7252], [0.0607, 0.9627]] as Cuadrilatero,
  proporcion: 2.824,
  columnas: 21,
};
const PARADO = {
  esquinas: [[0.3262, 0.5345], [0.6158, 0.4822], [0.7625, 0.8431], [0.3036, 0.9801]] as Cuadrilatero,
  proporcion: 1.071,
  columnas: 13,
};

/** Parte la frase en renglones parejos sin pasar de cierto número de letras. */
function renglones(texto: string, columnas: number): string[] {
  const salida: string[] = [];
  let linea = "";
  for (const palabra of texto.split(" ")) {
    if (linea && (linea + " " + palabra).length > columnas) {
      salida.push(linea);
      linea = palabra;
    } else linea = linea ? `${linea} ${palabra}` : palabra;
  }
  if (linea) salida.push(linea);
  return salida;
}

/** Dibuja la frase una sola vez: rojo = letra nítida, verde = halo del aerosol. */
async function plantilla(texto: string, proporcion: number, columnas: number, familia: string) {
  const alto = proporcion > 1 ? 720 : 1400;
  const ancho = Math.round(alto * proporcion);
  const lineas = renglones(texto, columnas);
  // Queda aire abajo para las letras que bajan del renglón.
  const paso = alto / (lineas.length + 0.32);
  const fuente = (px: number) => `720 ${px}px ${familia}`;
  await document.fonts.load(fuente(80), texto);
  const nueva = () => {
    const c = document.createElement("canvas");
    c.width = ancho;
    c.height = alto;
    return c;
  };
  const letra = nueva();
  const x = letra.getContext("2d", { willReadFrequently: false })!;
  let px = paso * 1.04;
  x.font = fuente(px);
  const mayor = Math.max(...lineas.map((l) => x.measureText(l).width));
  px = Math.min(px, (px * (ancho - 40)) / mayor);
  x.font = fuente(px);
  x.textBaseline = "alphabetic";
  x.fillStyle = "#f00";
  lineas.forEach((l, i) => x.fillText(l, 12, paso * i + paso / 2 + px * 0.34));
  const halo = nueva();
  const h = halo.getContext("2d")!;
  h.filter = `blur(${Math.round(paso * 0.09)}px)`;
  h.drawImage(letra, 0, 0);
  h.filter = "none";
  h.globalCompositeOperation = "source-in";
  h.fillStyle = "#0f0";
  h.fillRect(0, 0, ancho, alto);
  const junta = nueva();
  const j = junta.getContext("2d")!;
  j.fillStyle = "#000";
  j.fillRect(0, 0, ancho, alto);
  j.globalCompositeOperation = "lighter";
  j.drawImage(letra, 0, 0);
  j.drawImage(halo, 0, 0);
  return { junta, lineas: lineas.length + 0.32 };
}

const DIBUJO = `
uniform sampler2D uFrase;
uniform mat3 uPlano;
uniform float uPinta;
uniform float uLineas;
uniform float uProp;
vec4 pintar(vec2 uv, vec2 px) {
  vec3 q = uPlano * vec3(uv, 1.0);
  vec2 t = q.xy / q.z;
  vec2 f = texture(uFrase, t).rg;
  if (q.z < 0.0 || t.x < 0.0 || t.x > 1.0 || t.y < 0.0 || t.y > 1.0) return vec4(0.0);
  // El aerosol recorre cada renglón de izquierda a derecha.
  float linea = floor(clamp(t.y, 0.0, 0.999) * uLineas);
  float mano = uPinta * (ceil(uLineas - 0.4) + 0.35) - min(linea, ceil(uLineas - 0.4) - 1.0) - t.x;
  vec2 g = t * vec2(uProp, 1.0);
  float n1 = ruido(g * 210.0);
  float n2 = ruido(g * 46.0 + 7.0);
  float n3 = azar(floor(g * 520.0));
  float seco = smoothstep(0.0, 0.16, mano + (n2 - 0.5) * 0.10);
  float cuerpo = smoothstep(0.32, 0.62, f.r + (n1 - 0.5) * 0.34) * (0.80 + 0.20 * n2);
  float niebla = f.g * (0.10 + 0.16 * step(0.80, n3)) * (1.0 - cuerpo);
  float cubre = (cuerpo + niebla) * seco;
  // Nube fresca justo donde va la boquilla.
  float boquilla = exp(-pow((mano - 0.03) * 13.0, 2.0)) * f.g * 0.55 * (0.4 + 0.6 * n3) * step(0.0005, uPinta) * step(uPinta, 0.9995);
  cubre = clamp(cubre + boquilla, 0.0, 0.94);
  // La pintura toma la luz del piso: donde hay sombra, se oscurece con él.
  float piso = dot(texture(uFoto, uv).rgb, vec3(0.299, 0.587, 0.114));
  float luz = smoothstep(0.16, 0.74, piso);
  vec3 tinta = mix(vec3(0.33, 0.075, 0.06), vec3(0.88, 0.205, 0.055), luz) * (0.92 + 0.12 * n1);
  return vec4(tinta * cubre, cubre);
}`;

export function Diagnostico() {
  const escena = React.useRef<HTMLElement>(null);
  const losa = React.useRef<HTMLDivElement>(null);
  const piso = React.useRef<HTMLDivElement>(null);
  const img = React.useRef<HTMLImageElement>(null);

  React.useEffect(() => {
    const el = losa.current;
    if (!escena.current || !el || !piso.current || !img.current) return;
    let modo = ACOSTADO;
    let matriz = fotoAPlano(modo.esquinas);
    let lineas = 4;
    let parado = false;
    return fotoViva({
      escena: el,
      caja: piso.current,
      img: img.current,
      dibujo: DIBUJO,
      uniformes: ["uPlano", "uPinta", "uLineas", "uProp"],
      texturas: async () => {
        parado = window.matchMedia("(max-aspect-ratio: 11/10)").matches;
        modo = parado ? PARADO : ACOSTADO;
        matriz = fotoAPlano(modo.esquinas);
        const familia = getComputedStyle(el).fontFamily.split(",")[0];
        const frase = await plantilla(SERVICIO.quote, modo.proporcion, modo.columnas, familia);
        lineas = frase.lineas;
        return { uFrase: { fuente: frase.junta, mipmap: true } };
      },
      paso: (r) => {
        // Empieza cuando asoma el primer renglón y termina con la frase a la vista.
        const alto = el.offsetHeight / window.innerHeight;
        const pinta = parte(r.entrada, alto * 0.62 + 0.18, alto * 0.86 + 0.34);
        return {
          valores: { uPlano: matriz, uPinta: mezcla(0, 1, pinta), uLineas: lineas, uProp: modo.proporcion },
        };
      },
      alCambiar: (viva) => {
        el.dataset.viva = viva ? "si" : "no";
      },
    });
  }, []);

  return (
    <section ref={escena} className="diagnostico" id="diagnostico" data-momento="diagnostico">
      <div ref={losa} className="losa">
        <Retrato
          foto={FOTOS.losa}
          refImg={img}
          sizes="(max-aspect-ratio: 11/10) 176vw, 100vw"
          className="losa__foto"
        />
        <div ref={piso} className="losa__piso" aria-hidden="true" />
        <Rotulo id="diagnostico" className="losa__rotulo">
          {SERVICIO.title}
        </Rotulo>
        <blockquote className="losa__frase">{SERVICIO.quote}</blockquote>
      </div>
      <div className="diagnostico__cuerpo">
        <h3>Así se ve en la práctica</h3>
        <ul>
          {SERVICIO.practice.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
        <Link href={`/servicios#${SERVICIO.slug}`} className="enlace">
          Ver en detalle
        </Link>
      </div>
    </section>
  );
}
