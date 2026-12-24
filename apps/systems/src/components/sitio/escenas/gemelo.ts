import { abrirContexto, crearPrograma, crearTextura, medirLienzo, traerImagen, type Programa } from "../motor/gl";
import { LEJOS, camara, pivote, type Marco } from "./gemelo-camara";

/**
 * Foto que se ilumina con el amanecer y luego se convierte en su gemelo digital.
 *
 * Trabaja con dos archivos: la foto (con el cielo transparente) y su mapa de
 * profundidad (blanco = cerca). El mapa dice a qué distancia está cada cosa, y
 * con eso cada píxel puede volverse un punto en el espacio.
 */

export interface DatosGemelo {
  foto: string;
  prof: string;
  /** Menos puntos para los celulares. */
  liviano: boolean;
}

export interface EstadoGemelo {
  ancho: number;
  alto: number;
  marco: Marco;
  /** 0 = siluetas antes del amanecer, 1 = luz completa. */
  sol: number;
  /** 0 = foto, 1 = todo barrido por el escaneo. */
  escaneo: number;
  /** 0 = cámara en la foto, 1 = cámara al otro lado del patio. */
  vuelo: number;
  /** Desplazamiento suave del puntero, de -1 a 1. */
  puntero: readonly [number, number];
  /** Opacidad general del gemelo. */
  luz: number;
  /** Dónde va la definición: centro y radios. Ahí los puntos se apagan para que se lea. */
  texto: readonly [number, number, number, number];
  verTexto: number;
}

/** De dónde sale el escaneo: la tableta. */
const ORIGEN: [number, number] = [0.478, 0.622];

const comun = `
uniform sampler2D uFoto;
uniform sampler2D uProf;
uniform vec4 uMarco;
uniform vec2 uRes;
uniform float uEscaneo;
uniform vec2 uOrigen;
uniform float uProp;
const float LEJOS = ${LEJOS.toFixed(1)};
float distancia(float d) { return 1.0 / (d * (1.0 - 1.0 / LEJOS) + 1.0 / LEJOS); }
vec3 espacio(vec2 uv, float d) {
  float z = distancia(d);
  vec2 p = (uv - 0.5) * vec2(1.0, uProp);
  return vec3(p * z, z);
}
`;

const VERT_FOTO = `#version 300 es
precision highp float;
out vec2 vPx;
uniform vec2 uRes;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vPx = vec2(p.x, 1.0 - p.y) * uRes;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAG_FOTO = `#version 300 es
precision highp float;
in vec2 vPx;
out vec4 color;
${comun}
uniform float uSol;
uniform vec2 uPuntero;
void main() {
  vec2 uv = (vPx - uMarco.xy) / uMarco.zw;
  if (uv.y < -0.01) { color = vec4(0.0); return; }
  // Paralaje: lo lejano se corre un poco, las personas se quedan en su sitio.
  float d0 = texture(uProf, uv).r;
  vec2 corre = uPuntero * 0.006 * (0.55 - d0);
  vec2 q = uv + corre;
  float d = texture(uProf, q).r;
  vec4 foto = texture(uFoto, vec2(q.x, min(q.y, 0.999)));
  float a = foto.a;
  vec3 c = foto.rgb / max(a, 0.002);
  float l = dot(c, vec3(0.299, 0.587, 0.114));

  // Antes del amanecer: siluetas frías, casi sin detalle.
  vec3 noche = c * vec3(0.16, 0.15, 0.30) + vec3(0.035, 0.030, 0.085);
  noche = mix(vec3(dot(noche, vec3(0.333))) * vec3(0.95, 0.85, 1.45), noche, 0.55);

  // La luz entra por la izquierda y toca primero lo que ya estaba soleado.
  float expuesto = smoothstep(0.12, 0.85, l);
  float frente = uSol * 2.05 - q.x * 0.55 - (1.0 - expuesto) * 0.55 - (1.0 - d) * 0.10;
  float k = smoothstep(0.0, 0.42, frente);
  // Los contenedores de la derecha se quedan en sombra: ahí va el texto.
  float derecha = smoothstep(0.700, 0.800, q.x) * (1.0 - smoothstep(0.38, 0.48, d));
  k *= 1.0 - 0.88 * derecha;
  float borde = smoothstep(0.0, 0.18, frente) * (1.0 - smoothstep(0.18, 0.75, frente));
  vec3 luz = mix(noche, c, k) + vec3(1.0, 0.46, 0.18) * borde * expuesto * 0.34 * (1.0 - derecha);

  // Debajo de la foto el piso se pierde en la noche.
  float fondo = smoothstep(0.80, 1.0, uv.y);
  luz = mix(luz, vec3(0.071, 0.075, 0.169), fondo);
  a = mix(a, 1.0, smoothstep(0.92, 0.99, uv.y));

  // Escaneo: por donde pasa la onda, la foto se apaga y queda el gemelo.
  vec3 p3 = espacio(q, d);
  vec3 o3 = espacio(uOrigen, 0.52);
  float r = length(p3 - o3);
  float onda = uEscaneo * 7.4 - 0.35;
  float pasado = smoothstep(onda + 0.02, onda - 0.10, r);
  float linea = smoothstep(0.075, 0.0, abs(r - onda)) * step(0.001, uEscaneo) * step(0.012, d);
  luz = mix(luz, vec3(0.071, 0.075, 0.169), pasado);
  luz += vec3(1.0, 0.80, 0.45) * linea * 0.95;
  a *= 1.0 - pasado;
  color = vec4(luz * a, a);
}`;

const VERT_PUNTOS = `#version 300 es
precision highp float;
precision highp int;
${comun}
uniform ivec2 uRejilla;
uniform mat3 uGiro;
uniform vec3 uPivote;
uniform vec3 uMueve;
uniform float uVuelo;
uniform float uGrueso;
uniform float uTapa;
uniform vec4 uTexto;
uniform float uVerTexto;
out vec3 vColor;
out float vLuz;
float azar(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  ivec2 celda = ivec2(gl_VertexID % uRejilla.x, gl_VertexID / uRejilla.x);
  vec2 g = vec2(celda);
  vec2 uv = (g + 0.5 + (vec2(azar(g), azar(g + 7.3)) - 0.5) * 0.7) / vec2(uRejilla);
  float d = texture(uProf, uv).r;
  vec2 e = 1.6 / vec2(textureSize(uProf, 0));
  float dx = abs(texture(uProf, uv + vec2(e.x, 0.0)).r - texture(uProf, uv - vec2(e.x, 0.0)).r);
  float dy = abs(texture(uProf, uv + vec2(0.0, e.y)).r - texture(uProf, uv - vec2(0.0, e.y)).r);
  vec4 foto = texture(uFoto, uv);
  vec3 p = espacio(uv, d + (azar(g + 3.1) - 0.5) * 0.004);
  float r = length(p - espacio(uOrigen, 0.52));
  float onda = uEscaneo * 7.4 - 0.35;
  float edad = onda - r;
  bool fuera = d < 0.012 || foto.a < 0.6 || dx + dy > 0.10 || edad < 0.0;
  // Al pasar la onda, el punto salta un poco y se asienta.
  float salto = exp(-edad * 7.0) * 0.05;
  p.y -= salto * (0.4 + azar(g + 1.7));
  vec3 v = uGiro * (p - uPivote) + uPivote + uMueve;
  vec2 q = v.xy / v.z / vec2(1.0, uProp) + 0.5;
  vec2 px = uMarco.xy + q * uMarco.zw;
  vec2 ndc = vec2(px.x / uRes.x, 1.0 - px.y / uRes.y) * 2.0 - 1.0;
  if (fuera || v.z < 0.25) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
  gl_Position = vec4(ndc, clamp((v.z + uTapa) / 12.0, 0.0, 1.0) * 2.0 - 1.0, 1.0);
  float celdaPx = uMarco.z / float(uRejilla.x);
  gl_PointSize = clamp(celdaPx * uGrueso * mix(1.42, 1.18, uVuelo) * p.z / v.z, 1.0, 9.0 + uTapa * 200.0);
  vec3 c = foto.rgb / max(foto.a, 0.01);
  float brillo = exp(-edad * 3.2);
  vColor = mix(c * 1.12 + 0.02, vec3(1.0, 0.86, 0.58), brillo * 0.85);
  vLuz = 1.0 - uVerTexto * smoothstep(1.0, 0.62, length((px - uTexto.xy) / uTexto.zw));
}`;

const FRAG_PUNTOS = `#version 300 es
precision mediump float;
in vec3 vColor;
in float vLuz;
uniform float uLuz;
out vec4 color;
void main() {
  vec2 p = gl_PointCoord - 0.5;
  if (dot(p, p) > 0.25) discard;
  float luz = uLuz * vLuz;
  color = vec4(vColor * luz, luz);
}`;

export async function abrirGemelo(lienzo: OffscreenCanvas, d: DatosGemelo): Promise<(e: EstadoGemelo) => void> {
  const [mapaFoto, mapaProf] = await Promise.all([
    traerImagen(d.foto, { premultiplyAlpha: "premultiply" }),
    traerImagen(d.prof),
  ]);
  const prop = mapaFoto.height / mapaFoto.width;
  const [columnas, filas] = d.liviano ? [408, 272] : [690, 460];
  const gl = abrirContexto(lienzo, true);
  const base = ["uFoto", "uProf", "uMarco", "uRes", "uEscaneo", "uOrigen", "uProp"];
  const [foto, puntos] = await Promise.all([
    crearPrograma(gl, VERT_FOTO, FRAG_FOTO, [...base, "uSol", "uPuntero"]),
    crearPrograma(gl, VERT_PUNTOS, FRAG_PUNTOS, [
      ...base,
      "uRejilla",
      "uGiro",
      "uPivote",
      "uMueve",
      "uVuelo",
      "uGrueso",
      "uTapa",
      "uLuz",
      "uTexto",
      "uVerTexto",
    ]),
  ]);
  gl.bindVertexArray(gl.createVertexArray());
  const texturas = [crearTextura(gl, mapaFoto, { premultiplicar: true }), crearTextura(gl, mapaProf, { unCanal: true })];
  texturas.forEach((t, i) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, t);
  });
  gl.clearColor(0, 0, 0, 0);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.depthFunc(gl.LEQUAL);

  return (e) => {
    if (!e.ancho) return;
    medirLienzo(gl, e.ancho, e.alto);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const comunes = (p: Programa) => {
      gl.useProgram(p.programa);
      gl.uniform1i(p.u.uFoto, 0);
      gl.uniform1i(p.u.uProf, 1);
      gl.uniform4f(p.u.uMarco, e.marco.x, e.marco.y, e.marco.ancho, e.marco.alto);
      gl.uniform2f(p.u.uRes, e.ancho, e.alto);
      gl.uniform1f(p.u.uEscaneo, e.escaneo);
      gl.uniform2f(p.u.uOrigen, ORIGEN[0], ORIGEN[1]);
      gl.uniform1f(p.u.uProp, prop);
    };

    if (e.escaneo < 1) {
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      comunes(foto);
      gl.uniform1f(foto.u.uSol, e.sol);
      gl.uniform2f(foto.u.uPuntero, e.puntero[0], e.puntero[1]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (e.escaneo > 0 && e.luz > 0.01) {
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      comunes(puntos);
      const { u } = puntos;
      const c = camara(e.vuelo, e.puntero);
      gl.uniformMatrix3fv(u.uGiro, false, c.m);
      gl.uniform3fv(u.uPivote, pivote(prop));
      gl.uniform3fv(u.uMueve, c.mueve);
      gl.uniform1f(u.uVuelo, e.vuelo);
      gl.uniform1f(u.uLuz, e.luz);
      gl.uniform4f(u.uTexto, ...e.texto);
      gl.uniform1f(u.uVerTexto, e.verTexto);
      // Entre punto y punto se colaba lo de atrás y las personas se veían huecas.
      // Una pasada invisible, más gruesa y un poco más lejos, tapa esos huecos.
      gl.colorMask(false, false, false, false);
      gl.uniform2i(u.uRejilla, columnas >> 1, filas >> 1);
      gl.uniform1f(u.uGrueso, 2.3);
      gl.uniform1f(u.uTapa, 0.07);
      gl.drawArrays(gl.POINTS, 0, (columnas >> 1) * (filas >> 1));
      gl.colorMask(true, true, true, true);
      gl.uniform2i(u.uRejilla, columnas, filas);
      gl.uniform1f(u.uGrueso, 1);
      gl.uniform1f(u.uTapa, 0);
      gl.drawArrays(gl.POINTS, 0, columnas * filas);
    }
  };
}
