"use client";

import * as React from "react";
import Link from "next/link";
import { FOTOS } from "@/content/imagenes";
import { SERVICES } from "@/content/services";
import { Retrato } from "../Retrato";
import { Rotulo } from "../Rotulo";
import { parte, pedirCuadro, tramo } from "../motor/cuadro";
import { abrirContexto, crearPrograma, crearTextura, escalaLienzo, type Programa } from "../motor/gl";
import { hayMovimiento, seguirRecorrido } from "../motor/recorrido";
import { COLORES, MURO } from "./muro";
import "./informacion.css";

const SERVICIO = SERVICES.find((s) => s.slug === "informacion-ordenada-para-decidir")!;

const NOMBRES: Record<(typeof COLORES)[number], string> = {
  naranja: "Naranja",
  rojo: "Rojo",
  azul: "Azul",
  verde: "Verde",
  aguamarina: "Aguamarina",
};
const CONTEO = COLORES.map((c, i) => ({ color: c, nombre: NOMBRES[c], total: MURO.filter((t) => t[0] === i).length }));
const AZULES = CONTEO.find((c) => c.color === "azul")!.total;
const OPCIONES = [5, AZULES, 14];

const VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec4 aA;
layout(location = 1) in vec4 aB;
layout(location = 2) in vec4 aCaja;
layout(location = 3) in float aEspera;
uniform vec2 uRes;
uniform vec4 uMarco;
uniform float uP;
uniform float uSalto;
out vec2 vUv;
out float vLuz;
void main() {
  int e = gl_VertexID % 4;
  vec2 uv = e == 0 ? aA.xy : e == 1 ? aA.zw : e == 2 ? aB.zw : aB.xy;
  vec2 k = vec2(e == 1 || e == 3 ? 1.0 : 0.0, e >= 2 ? 1.0 : 0.0);
  float t = clamp((uP - aEspera) / 0.42, 0.0, 1.0);
  float s = t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
  float arco = sin(3.14159 * t);
  vec2 de = uMarco.xy + uv * uMarco.zw;
  vec2 a = aCaja.xy + k * aCaja.zw;
  vec2 p = mix(de, a, s);
  vec2 centro = mix(uMarco.xy + (aA.xy + aA.zw + aB.xy + aB.zw) * 0.25 * uMarco.zw, aCaja.xy + aCaja.zw * 0.5, s);
  p = centro + (p - centro) * (1.0 + arco * 0.22);
  p.y -= arco * uSalto;
  vUv = uv;
  vLuz = 1.0 + arco * 0.10;
  gl_Position = vec4(p.x / uRes.x * 2.0 - 1.0, 1.0 - p.y / uRes.y * 2.0, 0.0, 1.0);
}`;

const FRAG = `#version 300 es
precision mediump float;
in vec2 vUv;
in float vLuz;
uniform sampler2D uFoto;
out vec4 color;
void main() { color = vec4(min(texture(uFoto, vUv).rgb * vLuz, 1.0), 1.0); }`;

interface Vivo {
  gl: WebGL2RenderingContext;
  lienzo: HTMLCanvasElement;
  prog: Programa;
  cajas: WebGLBuffer;
  escala: number;
  marco: number[];
  salto: number;
}

export function Informacion() {
  const pista = React.useRef<HTMLDivElement>(null);
  const fijo = React.useRef<HTMLDivElement>(null);
  const img = React.useRef<HTMLImageElement>(null);
  const cielo = React.useRef<HTMLDivElement>(null);
  const conteo = React.useRef<HTMLDListElement>(null);
  const pregunta = React.useRef<HTMLDivElement>(null);
  const respuesta = React.useRef<HTMLParagraphElement>(null);
  const [dicho, setDicho] = React.useState<number | null>(null);

  React.useEffect(() => {
    const f = fijo.current;
    const im = img.current;
    const c = conteo.current;
    if (!pista.current || !f || !im || !c || !hayMovimiento()) return;
    let vivo: Vivo | null = null;
    let creando = false;
    let fallo = false;
    let fin = false;
    let avance = 0;

    // Cada contenedor tiene su puesto en la barra de su color.
    const acomodar = (v: Vivo) => {
      const base = f.getBoundingClientRect();
      const i = im.getBoundingClientRect();
      v.escala = escalaLienzo(base.width, base.height);
      v.lienzo.width = Math.round(base.width * v.escala);
      v.lienzo.height = Math.round(base.height * v.escala);
      v.marco = [i.left - base.left, i.top - base.top, i.width, i.height].map((n) => n * v.escala);
      v.salto = base.height * 0.05 * v.escala;
      const barras = [...c.querySelectorAll<HTMLElement>(".barra")].map((b) => b.getBoundingClientRect());
      const filas = Number(getComputedStyle(c).getPropertyValue("--filas")) || 2;
      const puesto = COLORES.map(() => 0);
      const datos = new Float32Array(MURO.length * 5);
      // Primero salen los de arriba a la derecha: así la pared se desarma como se desarma de verdad.
      const orden = MURO.map((t, n) => ({ n, k: t[2] * 1.4 - t[1] * 0.35 })).sort((a, b) => a.k - b.k);
      const turno = new Float32Array(MURO.length);
      orden.forEach((o, k) => (turno[o.n] = k / MURO.length));
      MURO.forEach((t, n) => {
        const b = barras[t[0]];
        const q = puesto[t[0]]++;
        const niveles = Math.min(filas, CONTEO[t[0]].total);
        const alto = b.height / niveles;
        const ancho = alto * 0.84;
        const x = b.left - base.left + Math.floor(q / filas) * ancho;
        const y = b.top - base.top + (niveles - 1 - (q % filas)) * alto;
        datos.set([x * v.escala, y * v.escala, (ancho - 1) * v.escala, (alto - 1) * v.escala, turno[n] * 0.58], n * 5);
      });
      v.gl.bindBuffer(v.gl.ARRAY_BUFFER, v.cajas);
      v.gl.bufferData(v.gl.ARRAY_BUFFER, datos, v.gl.STATIC_DRAW);
    };

    const crear = async () => {
      creando = true;
      const lienzo = document.createElement("canvas");
      lienzo.className = "lienzo informacion__lienzo";
      lienzo.setAttribute("aria-hidden", "true");
      try {
        im.loading = "eager";
        await im.decode();
        const mapa = await createImageBitmap(im, { colorSpaceConversion: "none" });
        const gl = abrirContexto(lienzo, false);
        if (!gl) throw new Error("Sin WebGL2");
        const prog = await crearPrograma(gl, VERT, FRAG, ["uRes", "uMarco", "uP", "uSalto", "uFoto"]);
        crearTextura(gl, mapa);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        mapa.close();
        gl.bindVertexArray(gl.createVertexArray());
        const esquinas = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, esquinas);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(MURO.flatMap((t) => t.slice(1).map((n) => n / 10000))), gl.STATIC_DRAW);
        for (const [lugar, corre] of [[0, 0], [1, 16]]) {
          gl.enableVertexAttribArray(lugar);
          gl.vertexAttribPointer(lugar, 4, gl.FLOAT, false, 32, corre);
          gl.vertexAttribDivisor(lugar, 1);
        }
        const cajas = gl.createBuffer() as WebGLBuffer;
        gl.bindBuffer(gl.ARRAY_BUFFER, cajas);
        gl.enableVertexAttribArray(2);
        gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 20, 0);
        gl.vertexAttribDivisor(2, 1);
        gl.enableVertexAttribArray(3);
        gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 20, 16);
        gl.vertexAttribDivisor(3, 1);
        if (fin) return void gl.getExtension("WEBGL_lose_context")?.loseContext();
        vivo = { gl, lienzo, prog, cajas, escala: 1, marco: [0, 0, 1, 1], salto: 0 };
        im.closest("picture")?.after(lienzo);
        // Primero se coloca la gráfica: sin eso las barras no tienen medida.
        f.dataset.viva = "si";
        acomodar(vivo);
        pedirCuadro();
        dibujar();
      } catch (e) {
        fallo = true;
        if (process.env.NODE_ENV !== "production") console.warn("Pared sin animar:", e);
      } finally {
        creando = false;
      }
    };

    const soltar = () => {
      vivo?.gl.getExtension("WEBGL_lose_context")?.loseContext();
      vivo?.lienzo.remove();
      vivo = null;
      f.dataset.viva = "no";
    };

    const dibujar = () => {
      if (!vivo) return;
      const { gl, prog, lienzo, marco, salto } = vivo;
      gl.viewport(0, 0, lienzo.width, lienzo.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const p = parte(avance, 0.2, 0.74);
      if (p <= 0) return;
      gl.useProgram(prog.programa);
      gl.uniform2f(prog.u.uRes, lienzo.width, lienzo.height);
      gl.uniform4f(prog.u.uMarco, marco[0], marco[1], marco[2], marco[3]);
      gl.uniform1f(prog.u.uP, p);
      gl.uniform1f(prog.u.uSalto, salto);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, MURO.length);
    };

    const quitar = seguirRecorrido(pista.current, (r) => {
      if (r.cerca && !vivo && !creando && !fallo) void crear();
      else if (!r.cerca && vivo) soltar();
      if (!r.visible) return;
      avance = r.avance;
      dibujar();
      if (cielo.current) cielo.current.style.opacity = tramo(avance, 0.2, 0.42).toFixed(3);
      const ver = tramo(avance, 0.68, 0.8);
      c.style.setProperty("--ver", ver.toFixed(3));
      if (pregunta.current) {
        const fuera = tramo(avance, 0.2, 0.3);
        pregunta.current.style.opacity = (1 - fuera).toFixed(3);
        pregunta.current.style.visibility = fuera >= 1 ? "hidden" : "visible";
      }
      if (respuesta.current) {
        const llega = tramo(avance, 0.76, 0.88);
        respuesta.current.style.opacity = llega.toFixed(3);
        respuesta.current.style.transform = `translate3d(0, ${((1 - llega) * 20).toFixed(1)}px, 0)`;
      }
    });
    const observador = new ResizeObserver(() => {
      if (vivo) {
        acomodar(vivo);
        dibujar();
      }
    });
    observador.observe(f);
    return () => {
      fin = true;
      quitar();
      observador.disconnect();
      soltar();
    };
  }, []);

  return (
    <section className="informacion" id="informacion" data-momento="informacion">
      <div ref={pista} className="informacion__pista">
        <div ref={fijo} className="informacion__fijo">
          <Retrato foto={FOTOS.muro} refImg={img} sizes="max(100vw, 150vh)" className="informacion__foto" />
          <div ref={cielo} className="informacion__cielo" aria-hidden="true" />
          <Rotulo id="informacion">{SERVICIO.title}</Rotulo>

          <div ref={pregunta} className="pregunta">
            <p id="pregunta-azules">A ojo, ¿cuántos contenedores azules hay en la pared del frente?</p>
            <div role="group" aria-labelledby="pregunta-azules">
              {OPCIONES.map((n) => (
                <button key={n} type="button" aria-pressed={dicho === n} onClick={() => setDicho(n)}>
                  {n}
                </button>
              ))}
            </div>
          </div>

          <div className="grafica">
            <dl ref={conteo} className="conteo">
              {CONTEO.map((c) => (
                <div key={c.color}>
                  <dt>{c.nombre}</dt>
                  <dd>
                    <span className={`barra barra--${c.color}`} style={{ "--n": c.total } as React.CSSProperties} aria-hidden="true" />
                    <span className="conteo__total">{c.total}</span>
                  </dd>
                </div>
              ))}
            </dl>
            <p ref={respuesta} className="grafica__respuesta">
              <strong>
                Los azules son {AZULES}.{dicho !== null && dicho !== AZULES && ` Usted dijo ${dicho}.`}
                {dicho === AZULES && " Usted acertó."}
              </strong>
              <span>{SERVICIO.quote}</span>
            </p>
          </div>
        </div>
      </div>
      <div className="informacion__practica">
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
