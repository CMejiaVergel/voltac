import { abrirContexto, crearPrograma, medirLienzo } from "./gl";

/**
 * Pinta un equipo en 3D: el motor de Maintenance y la válvula de Digital Twins.
 *
 * Un estudio con tres cajas de luz, una sombra y pocos acabados. Cada pieza se
 * puede mover, encender de un color o cortar por la mitad para ver qué lleva adentro.
 */
export interface Malla {
  p: ArrayLike<number>;
  n: ArrayLike<number>;
  /** Qué tan metido está cada punto: 1 a la luz, 0 en el fondo de una ranura. */
  o?: ArrayLike<number>;
  i: ArrayLike<number>;
}

/** Color en luz lineal, aspereza, metal y dibujo (0 liso, 1 láminas, 2 hilos de cobre). */
export type Material = readonly [number, number, number, number, number, number];
type Color = readonly [number, number, number];

/** Una malla en su sitio. `lugar` son 16 números por columnas; solo giros y corridas. */
export interface Trazo {
  malla: number;
  material: Material;
  lugar: Float32Array;
  /** Color y cuánto, de 0 a 1. */
  enciende?: readonly [number, number, number, number];
  /** Si le toca el corte. */
  corta?: boolean;
  /** Las chispas y las burbujas no la dan. */
  sinSombra?: boolean;
}

export interface Vista {
  ancho: number;
  alto: number;
  nitidez: number;
  giro: ArrayLike<number>;
  proyeccion: Float32Array;
  /** Hasta qué z se ve lo que se corta. Sin esto no hay corte. */
  corte?: number;
}

export interface Estudio {
  /** Color del aire, abajo y arriba. */
  bajo: Color;
  alto: Color;
  /** Color de la cara que queda al cortar. */
  tapa?: Color;
  /** Radio de lo que alcanza a dar sombra. */
  radio: number;
}

const VERTICES = `#version 300 es
layout(location = 0) in vec3 aP;
layout(location = 1) in vec3 aN;
layout(location = 2) in float aO;
uniform mat4 uProyeccion;
uniform mat3 uGiro;
uniform mat4 uLuz;
uniform mat4 uLugar;
out vec3 vP;
out vec3 vN;
out vec3 vM;
out vec3 vQ;
out float vO;
out vec4 vS;
void main() {
  vec3 p = (uLugar * vec4(aP, 1.0)).xyz;
  vP = uGiro * p;
  vN = uGiro * (mat3(uLugar) * aN);
  vM = aP;
  vQ = p;
  vO = aO;
  vS = uLuz * vec4(vP + vN * 0.03, 1.0);
  gl_Position = uProyeccion * vec4(vP, 1.0);
}`;

const FRAGMENTOS = `#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 vP;
in vec3 vN;
in vec3 vM;
in vec3 vQ;
in float vO;
in vec4 vS;
uniform sampler2DShadow uSombra;
uniform vec3 uColor;
uniform vec3 uTipo; // aspereza, metal, dibujo
uniform vec4 uEnciende;
uniform vec2 uCorte; // z, si corta
uniform vec3 uTapa;
uniform vec3 uBajo;
uniform vec3 uAlto;
out vec4 sale;

const vec3 LUZ = normalize(vec3(-0.42, 0.86, 0.62));

float azar(float n) { return fract(sin(n * 78.233) * 43758.5453); }

/* Un estudio: caja de luz arriba, una franja a cada lado y el color del fondo. */
vec3 estudio(vec3 d, float a) {
  float b = mix(0.05, 0.6, a);
  vec3 c = mix(uBajo, uAlto, smoothstep(-0.7, 0.8, d.y));
  float techo = smoothstep(0.62 - b, 0.62 + b, d.y) * smoothstep(-0.95 - b, -0.95 + b, d.x) * smoothstep(0.75 + b, 0.75 - b, d.x);
  float izq = smoothstep(0.7 - b, 0.7 + b, -d.x) * smoothstep(-0.55 - b, -0.55 + b, d.y) * smoothstep(0.62 + b, 0.62 - b, d.y);
  float der = smoothstep(0.84 - b, 0.84 + b, d.x) * smoothstep(-0.3 - b, -0.3 + b, d.y);
  c += vec3(1.0, 0.98, 0.94) * techo * mix(2.6, 1.05, a);
  c += vec3(0.86, 0.97, 1.0) * izq * mix(1.5, 0.62, a);
  c += vec3(1.0, 0.86, 0.66) * der * mix(1.5, 0.55, a);
  return c;
}

float sombra() {
  vec3 q = vS.xyz / vS.w * 0.5 + 0.5;
  if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) return 1.0;
  float s = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) s += texture(uSombra, vec3(q.xy + vec2(x, y) * 1.35 / 1024.0, q.z - 0.0016));
  return s / 9.0;
}

vec3 revelar(vec3 c) {
  c = c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14);
  return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
}

void main() {
  float dibujo = uTipo.z;
  if (uCorte.y > 0.5) {
    if (vQ.z > uCorte.x) discard;
    if (!gl_FrontFacing) {
      // La cara cortada va plana y rayada, como en un plano.
      float raya = (vQ.x + vQ.y) * 11.0;
      float ancho = fwidth(raya);
      float linea = smoothstep(0.5 - ancho, 0.5, abs(fract(raya) - 0.5) + 0.12) * (1.0 - smoothstep(0.25, 0.6, ancho));
      vec3 tapa = mix(uTapa, uTapa * 0.55, linea);
      sale = vec4(mix(tapa, uEnciende.rgb, uEnciende.a), 1.0);
      return;
    }
  }
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  vec3 v = normalize(vec3(0.0, 0.0, 24.0) - vP);
  vec3 color = uColor;
  float aspera = uTipo.x;
  float metal = uTipo.y;
  float hondo = vO;
  if (dibujo > 0.5 && dibujo < 1.5) {
    // Láminas: miles de hojas delgadas una detrás de otra
    float hoja = vM.x * 46.0;
    float ve = 1.0 - smoothstep(0.35, 0.75, fwidth(hoja));
    color *= 1.0 - ve * 0.34 * smoothstep(0.34, 0.5, abs(fract(hoja) - 0.5)) + (azar(floor(hoja)) - 0.5) * 0.1;
  } else if (dibujo > 1.5) {
    // Cobre: hilos en cada manojo
    color *= 0.86 + 0.24 * sin((atan(vM.z, vM.y) * 60.0 + vM.x * 90.0));
  }
  float s = sombra();
  float luz = max(dot(n, LUZ), 0.0) * s;
  float contra = max(dot(n, normalize(vec3(0.8, 0.12, 0.35))), 0.0);
  vec3 ambiente = mix(uBajo + 0.03, uAlto + vec3(0.26, 0.19, 0.18), 0.5 + 0.5 * n.y);
  vec3 difusa = color * (1.0 - metal) * (ambiente * hondo + vec3(1.0, 0.96, 0.9) * luz * 0.98 + vec3(1.0, 0.8, 0.58) * contra * 0.16);
  float roce = pow(1.0 - max(dot(n, v), 0.0), 5.0);
  vec3 f0 = mix(vec3(0.045), color, metal);
  vec3 brillo = f0 + (max(vec3(1.0 - aspera), f0) - f0) * roce;
  vec3 h = normalize(LUZ + v);
  float punta = pow(max(dot(n, h), 0.0), mix(420.0, 14.0, aspera)) * mix(1.5, 0.22, aspera) * s;
  vec3 reflejo = estudio(reflect(-v, n), aspera) * brillo * mix(0.5, 1.0, hondo) + brillo * punta;
  vec3 c = difusa + reflejo + color * metal * 0.05;
  // Lo que hay que mirar se enciende de su color.
  float gris = min(dot(c, vec3(0.33)), 1.3);
  c = mix(c, uEnciende.rgb * (0.22 + 0.7 * gris) + vec3(0.4) * pow(gris / 1.3, 12.0), uEnciende.a * 0.94);
  sale = vec4(revelar(c), 1.0);
}`;

const V_SOMBRA = VERTICES.replace("gl_Position = uProyeccion * vec4(vP, 1.0);", "gl_Position = uLuz * vec4(vP, 1.0);");
const F_SOMBRA = `#version 300 es
precision mediump float;
in vec3 vQ;
uniform vec2 uCorte;
void main() { if (uCorte.y > 0.5 && vQ.z > uCorte.x) discard; }`;

const LADO_SOMBRA = 1024;

/** De la luz: una caja recta alrededor del equipo. */
function matrizDeLuz(radio: number): Float32Array {
  const l = Math.hypot(-0.42, 0.86, 0.62);
  const z = [-0.42 / l, 0.86 / l, 0.62 / l];
  const d = Math.hypot(z[2], z[0]);
  const x = [z[2] / d, 0, -z[0] / d];
  const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
  const r = 1 / radio;
  // prettier-ignore
  return new Float32Array([
    x[0] * r, y[0] * r, -z[0] * r, 0,
    x[1] * r, y[1] * r, -z[1] * r, 0,
    x[2] * r, y[2] * r, -z[2] * r, 0,
    0, 0, 0, 1,
  ]);
}

/** Corre una pieza y la gira alrededor de su eje. */
export function lugar([x, y, z]: readonly [number, number, number], eje: "x" | "y" = "x", giro = 0): Float32Array {
  const [s, c] = [Math.sin(giro), Math.cos(giro)];
  // prettier-ignore
  return eje === "x"
    ? new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, x, y, z, 1])
    : new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, x, y, z, 1]);
}

export async function abrirPintor(lienzo: OffscreenCanvas, mallas: Malla[], { bajo, alto: arriba, tapa = [1, 1, 1], radio }: Estudio): Promise<(vista: Vista, trazos: Trazo[]) => void> {
  const gl = abrirContexto(lienzo, true, true);
  const nombres = ["uProyeccion", "uGiro", "uLuz", "uLugar", "uSombra", "uColor", "uTipo", "uEnciende", "uCorte", "uTapa", "uBajo", "uAlto"];
  const [vista, sombra] = await Promise.all([crearPrograma(gl, VERTICES, FRAGMENTOS, nombres), crearPrograma(gl, V_SOMBRA, F_SOMBRA, nombres)]);

  gl.vertexAttrib1f(2, 1);
  const cuerpos = mallas.map((m) => {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    for (const [sitio, datos, n] of [[0, m.p, 3], [1, m.n, 3], [2, m.o, 1]] as const) {
      if (!datos) continue;
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, datos instanceof Float32Array ? datos : new Float32Array(datos), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(sitio);
      gl.vertexAttribPointer(sitio, n, gl.FLOAT, false, 0, 0);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.i instanceof Uint32Array ? m.i : new Uint32Array(m.i), gl.STATIC_DRAW);
    return { vao, cuantos: m.i.length };
  });

  const mapa = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, mapa);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, LADO_SOMBRA, LADO_SOMBRA);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const cuarto = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, cuarto);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, mapa, 0);
  gl.drawBuffers([gl.NONE]);
  const luz = matrizDeLuz(radio);
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0, 0, 0, 0);

  return ({ ancho, alto, nitidez, giro, proyeccion, corte }, trazos) => {
    const m = new Float32Array(giro);
    const pintar = (p: typeof vista, conColor: boolean) => {
      gl.useProgram(p.programa);
      gl.uniformMatrix3fv(p.u.uGiro, false, m);
      gl.uniformMatrix4fv(p.u.uLuz, false, luz);
      if (conColor) {
        gl.uniformMatrix4fv(p.u.uProyeccion, false, proyeccion);
        gl.uniform1i(p.u.uSombra, 0);
        gl.uniform3f(p.u.uBajo, ...(bajo as [number, number, number]));
        gl.uniform3f(p.u.uAlto, ...(arriba as [number, number, number]));
        gl.uniform3f(p.u.uTapa, ...(tapa as [number, number, number]));
      }
      for (const t of trazos) {
        if (!conColor && t.sinSombra) continue;
        gl.uniformMatrix4fv(p.u.uLugar, false, t.lugar);
        gl.uniform2f(p.u.uCorte, corte ?? 0, corte !== undefined && t.corta ? 1 : 0);
        if (conColor) {
          const [r, g, b, aspera, metal, dibujo] = t.material;
          gl.uniform3f(p.u.uColor, r, g, b);
          gl.uniform3f(p.u.uTipo, aspera, metal, dibujo);
          const e = t.enciende;
          gl.uniform4f(p.u.uEnciende, e?.[0] ?? 0, e?.[1] ?? 0, e?.[2] ?? 0, e?.[3] ?? 0);
        }
        const c = cuerpos[t.malla];
        gl.bindVertexArray(c.vao);
        gl.drawElements(gl.TRIANGLES, c.cuantos, gl.UNSIGNED_INT, 0);
      }
    };
    gl.bindFramebuffer(gl.FRAMEBUFFER, cuarto);
    gl.viewport(0, 0, LADO_SOMBRA, LADO_SOMBRA);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(2, 4);
    pintar(sombra, false);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    medirLienzo(gl, Math.round(ancho * nitidez), Math.round(alto * nitidez));
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.bindTexture(gl.TEXTURE_2D, mapa);
    pintar(vista, true);
  };
}
