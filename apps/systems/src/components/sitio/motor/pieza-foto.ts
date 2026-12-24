import { abrirContexto, crearPrograma, crearTextura, medirLienzo, traerImagen } from "./gl";
import { dibujarPlantilla, type Letrero } from "./plantilla";

/** Lo que dibuja `foto-viva.ts`, ya dentro del taller. */
export type Valor = number | readonly number[];

export interface Textura {
  /** Dirección de una imagen, o un letrero para dibujar aquí mismo. */
  fuente: string | Letrero;
  unCanal?: boolean;
  mipmap?: boolean;
}

export interface DatosFoto {
  /** Cuerpo del sombreador: debe definir `vec4 pintar(vec2 uv, vec2 px)`. */
  dibujo: string;
  uniformes: string[];
  foto: string;
  /** Ancho con que se sube la foto a la gráfica. */
  anchoFoto: number;
  texturas: Record<string, Textura>;
}

export interface EstadoFoto {
  ancho: number;
  alto: number;
  /** Dónde cae la foto dentro del lienzo: x, y, ancho y alto. */
  marco: readonly [number, number, number, number];
  valores: Record<string, Valor>;
}

const VERT = `#version 300 es
precision highp float;
out vec2 vPx;
uniform vec2 uRes;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vPx = vec2(p.x, 1.0 - p.y) * uRes;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const cabeza = `#version 300 es
precision highp float;
in vec2 vPx;
out vec4 color;
uniform vec2 uRes;
uniform vec4 uMarco;
uniform sampler2D uFoto;
float azar(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ruido(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(azar(i), azar(i + vec2(1, 0)), f.x), mix(azar(i + vec2(0, 1)), azar(i + vec2(1, 1)), f.x), f.y);
}
`;

const cola = `
void main() {
  vec2 uv = (vPx - uMarco.xy) / uMarco.zw;
  color = pintar(uv, vPx);
}`;

export async function abrirFoto(lienzo: OffscreenCanvas, d: DatosFoto): Promise<(e: EstadoFoto) => void> {
  const nombres = Object.keys(d.texturas);
  const [mapa, ...extras] = await Promise.all([
    traerImagen(d.foto, { resizeWidth: d.anchoFoto, resizeQuality: "medium" }),
    ...nombres.map((n) => {
      const { fuente } = d.texturas[n];
      return typeof fuente === "string" ? traerImagen(fuente) : dibujarPlantilla(fuente);
    }),
  ]);
  const gl = abrirContexto(lienzo);
  const prog = await crearPrograma(gl, VERT, cabeza + d.dibujo + cola, ["uRes", "uMarco", "uFoto", ...nombres, ...d.uniformes]);
  const texturas = [crearTextura(gl, mapa), ...extras.map((x, i) => crearTextura(gl, x, d.texturas[nombres[i]]))];
  gl.bindVertexArray(gl.createVertexArray());
  gl.useProgram(prog.programa);
  gl.disable(gl.BLEND);
  texturas.forEach((t, i) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.uniform1i(prog.u[i ? nombres[i - 1] : "uFoto"], i);
  });

  return ({ ancho, alto, marco, valores }) => {
    if (!ancho || !valores) return;
    medirLienzo(gl, ancho, alto);
    gl.uniform2f(prog.u.uRes, ancho, alto);
    gl.uniform4f(prog.u.uMarco, ...marco);
    for (const nombre in valores) {
      const v = valores[nombre];
      const u = prog.u[nombre];
      if (!u) continue;
      if (typeof v === "number") gl.uniform1f(u, v);
      else if (v.length === 2) gl.uniform2f(u, v[0], v[1]);
      else if (v.length === 3) gl.uniform3f(u, v[0], v[1], v[2]);
      else if (v.length === 4) gl.uniform4f(u, v[0], v[1], v[2], v[3]);
      else if (v.length === 9) gl.uniformMatrix3fv(u, false, v as number[]);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}
