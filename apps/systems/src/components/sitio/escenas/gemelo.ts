import { abrirContexto, crearPrograma, crearTextura, escalaLienzo, type Programa } from "../motor/gl";

/**
 * Foto que se ilumina con el amanecer y luego se convierte en su gemelo digital.
 *
 * Trabaja con dos archivos: la foto (con el cielo transparente) y su mapa de
 * profundidad (blanco = cerca). El mapa dice a qué distancia está cada cosa, y
 * con eso cada píxel puede volverse un punto en el espacio.
 */

export interface Marco {
  x: number;
  y: number;
  ancho: number;
  alto: number;
}

export interface EstadoGemelo {
  /** 0 = siluetas antes del amanecer, 1 = luz completa. */
  sol: number;
  /** 0 = foto, 1 = todo barrido por el escaneo. */
  escaneo: number;
  /** 0 = cámara en la foto, 1 = cámara al otro lado del patio. */
  vuelo: number;
  /** Desplazamiento suave del puntero, de -1 a 1. */
  puntero: [number, number];
  /** Opacidad general del gemelo. */
  luz: number;
}

const LEJOS = 7;
/** Punto alrededor del que gira la cámara, en coordenadas de la foto. */
const PIVOTE: [number, number, number] = [0.54, 0.6, 2.05];
/** De dónde sale el escaneo: la tableta. */
export const ORIGEN: [number, number] = [0.478, 0.622];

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
  k *= 1.0 - 0.80 * derecha;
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
  vLuz = 1.0;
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
  color = vec4(vColor * uLuz, uLuz);
}`;

function giro(guinada: number, cabeceo: number): number[] {
  const cy = Math.cos(guinada);
  const sy = Math.sin(guinada);
  const cx = Math.cos(cabeceo);
  const sx = Math.sin(cabeceo);
  // Por columnas, como lo pide WebGL.
  return [cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy];
}

export class Gemelo {
  private gl: WebGL2RenderingContext;
  private foto!: Programa;
  private puntos!: Programa;
  private texturas: WebGLTexture[] = [];
  private rejilla: [number, number];
  private prop: number;
  private escala = 1;
  private camara = { m: giro(0, 0), mueve: [0, 0, 0] as [number, number, number] };
  marco: Marco = { x: 0, y: 0, ancho: 1, alto: 1 };
  listo = false;

  private constructor(
    private lienzo: HTMLCanvasElement,
    gl: WebGL2RenderingContext,
    proporcion: number,
    liviano: boolean,
  ) {
    this.gl = gl;
    this.prop = proporcion;
    this.rejilla = liviano ? [408, 272] : [690, 460];
  }

  static async crear(
    lienzo: HTMLCanvasElement,
    foto: ImageBitmap,
    prof: ImageBitmap,
    liviano: boolean,
  ): Promise<Gemelo | null> {
    const gl = abrirContexto(lienzo, true);
    if (!gl) return null;
    const g = new Gemelo(lienzo, gl, foto.height / foto.width, liviano);
    const base = ["uFoto", "uProf", "uMarco", "uRes", "uEscaneo", "uOrigen", "uProp"];
    const [a, b] = await Promise.all([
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
      ]),
    ]);
    g.foto = a;
    g.puntos = b;
    // Una subida por cuadro: mandar las dos de golpe se nota.
    g.texturas.push(crearTextura(gl, foto, { premultiplicar: true }));
    await new Promise((r) => requestAnimationFrame(r));
    g.texturas.push(crearTextura(gl, prof, { unCanal: true }));
    gl.bindVertexArray(gl.createVertexArray());
    g.listo = true;
    return g;
  }

  ajustar(ancho: number, alto: number, marco: Marco) {
    this.escala = escalaLienzo(ancho, alto);
    const w = Math.round(ancho * this.escala);
    const h = Math.round(alto * this.escala);
    if (this.lienzo.width !== w || this.lienzo.height !== h) {
      this.lienzo.width = w;
      this.lienzo.height = h;
    }
    this.marco = marco;
  }

  /** Dónde cae en pantalla un punto de la foto a cierta profundidad. */
  proyectar(u: number, v: number, d: number): { x: number; y: number; z: number } {
    const z = 1 / (d * (1 - 1 / LEJOS) + 1 / LEJOS);
    const p = [(u - 0.5) * z, (v - 0.5) * this.prop * z, z];
    const piv = this.pivote();
    const r = [p[0] - piv[0], p[1] - piv[1], p[2] - piv[2]];
    const m = this.camara.m;
    const t = this.camara.mueve;
    const x = m[0] * r[0] + m[3] * r[1] + m[6] * r[2] + piv[0] + t[0];
    const y = m[1] * r[0] + m[4] * r[1] + m[7] * r[2] + piv[1] + t[1];
    const zz = m[2] * r[0] + m[5] * r[1] + m[8] * r[2] + piv[2] + t[2];
    return {
      x: this.marco.x + (x / zz + 0.5) * this.marco.ancho,
      y: this.marco.y + (y / zz / this.prop + 0.5) * this.marco.alto,
      z: zz,
    };
  }

  private pivote(): [number, number, number] {
    return [(PIVOTE[0] - 0.5) * PIVOTE[2], (PIVOTE[1] - 0.5) * this.prop * PIVOTE[2], PIVOTE[2]];
  }

  dibujar(e: EstadoGemelo) {
    if (!this.listo) return;
    const { gl, escala: s, marco: m } = this;
    const v = e.vuelo;
    this.camara.m = giro(-0.44 * v + e.puntero[0] * 0.03 * v, 0.32 * v + e.puntero[1] * 0.02 * v);
    this.camara.mueve = [0.05 * v, 0.06 * v, 0.6 * v];

    gl.viewport(0, 0, this.lienzo.width, this.lienzo.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texturas[0]);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.texturas[1]);

    const comunes = (p: Programa) => {
      gl.useProgram(p.programa);
      gl.uniform1i(p.u.uFoto, 0);
      gl.uniform1i(p.u.uProf, 1);
      gl.uniform4f(p.u.uMarco, m.x * s, m.y * s, m.ancho * s, m.alto * s);
      gl.uniform2f(p.u.uRes, this.lienzo.width, this.lienzo.height);
      gl.uniform1f(p.u.uEscaneo, e.escaneo);
      gl.uniform2f(p.u.uOrigen, ORIGEN[0], ORIGEN[1]);
      gl.uniform1f(p.u.uProp, this.prop);
    };

    if (e.escaneo < 1) {
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      comunes(this.foto);
      gl.uniform1f(this.foto.u.uSol, e.sol);
      gl.uniform2f(this.foto.u.uPuntero, e.puntero[0], e.puntero[1]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (e.escaneo > 0 && e.luz > 0.01) {
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      comunes(this.puntos);
      const u = this.puntos.u;
      gl.uniformMatrix3fv(u.uGiro, false, this.camara.m);
      gl.uniform3fv(u.uPivote, this.pivote());
      gl.uniform3fv(u.uMueve, this.camara.mueve);
      gl.uniform1f(u.uVuelo, v);
      gl.uniform1f(u.uLuz, e.luz);
      // Entre punto y punto se colaba lo de atrás y las personas se veían huecas.
      // Una pasada invisible, más gruesa y un poco más lejos, tapa esos huecos.
      const [w, h] = this.rejilla;
      gl.depthFunc(gl.LEQUAL);
      gl.colorMask(false, false, false, false);
      gl.uniform2i(u.uRejilla, w >> 1, h >> 1);
      gl.uniform1f(u.uGrueso, 2.3);
      gl.uniform1f(u.uTapa, 0.07);
      gl.drawArrays(gl.POINTS, 0, (w >> 1) * (h >> 1));
      gl.colorMask(true, true, true, true);
      gl.uniform2i(u.uRejilla, w, h);
      gl.uniform1f(u.uGrueso, 1);
      gl.uniform1f(u.uTapa, 0);
      gl.drawArrays(gl.POINTS, 0, w * h);
    }
  }

  cerrar() {
    this.listo = false;
    const { gl } = this;
    for (const t of this.texturas) gl.deleteTexture(t);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
