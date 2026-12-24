import { abrirContexto, crearPrograma, crearTextura, medirLienzo, traerImagen } from "../motor/gl";
import { MURO } from "./muro";

/** Los contenedores de la foto, uno por uno, viajando de la pared a su barra. */
export interface DatosPared {
  foto: string;
}

export interface EstadoPared {
  ancho: number;
  alto: number;
  marco: readonly [number, number, number, number];
  /** Por contenedor: x, y, ancho y alto de su puesto en la barra, y su turno de salida. */
  puestos: Float32Array;
  /** Altura del salto, en píxeles del lienzo. */
  salto: number;
  /** 0 = todos en la pared, 1 = todos en su barra. */
  avance: number;
}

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

export async function abrirPared(lienzo: OffscreenCanvas, d: DatosPared): Promise<(e: EstadoPared) => void> {
  const mapa = await traerImagen(d.foto);
  const gl = abrirContexto(lienzo);
  const { programa, u } = await crearPrograma(gl, VERT, FRAG, ["uRes", "uMarco", "uP", "uSalto", "uFoto"]);
  crearTextura(gl, mapa, { mipmap: true });
  gl.bindVertexArray(gl.createVertexArray());
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(MURO.flatMap((t) => t.slice(1).map((n) => n / 10000))), gl.STATIC_DRAW);
  const campo = (lugar: number, cuantos: number, salto: number, corre: number) => {
    gl.enableVertexAttribArray(lugar);
    gl.vertexAttribPointer(lugar, cuantos, gl.FLOAT, false, salto, corre);
    gl.vertexAttribDivisor(lugar, 1);
  };
  campo(0, 4, 32, 0);
  campo(1, 4, 32, 16);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  campo(2, 4, 20, 0);
  campo(3, 1, 20, 16);
  gl.useProgram(programa);
  gl.clearColor(0, 0, 0, 0);
  let puestos: Float32Array | null = null;

  return (e) => {
    if (!e.ancho) return;
    if (e.puestos !== puestos) {
      puestos = e.puestos;
      gl.bufferData(gl.ARRAY_BUFFER, puestos, gl.STATIC_DRAW);
    }
    medirLienzo(gl, e.ancho, e.alto);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (e.avance <= 0) return;
    gl.uniform2f(u.uRes, e.ancho, e.alto);
    gl.uniform4f(u.uMarco, ...e.marco);
    gl.uniform1f(u.uP, e.avance);
    gl.uniform1f(u.uSalto, e.salto);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, MURO.length);
  };
}
