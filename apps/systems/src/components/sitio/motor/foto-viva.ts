import { abrirContexto, crearPrograma, crearTextura, escalaLienzo, type Programa } from "./gl";
import { hayMovimiento, seguirRecorrido, type Recorrido } from "./recorrido";
import { pedirCuadro } from "./cuadro";

/**
 * Una foto de la página dibujada con un sombreador propio.
 *
 * La `<img>` sigue en su sitio y siempre se ve: el lienzo solo dibuja encima lo
 * que se mueve (pintura, flujo), casi todo transparente. Así la foto conserva su
 * nitidez y quien no tiene gráfica, o pidió menos movimiento, no pierde nada.
 * El lienzo se crea cuando la escena está por llegar y se libera al alejarse.
 *
 * El color que devuelve `pintar` va premultiplicado: con alfa 0 suma luz, con
 * color 0 oscurece.
 */
export type Valor = number | readonly number[];

export interface OpcionesFotoViva {
  escena: HTMLElement;
  /** Caja que cubre el lienzo. Puede ser solo la parte de la foto que cambia. */
  caja: HTMLElement;
  img: HTMLImageElement;
  /** Cuerpo del sombreador: debe definir `vec4 pintar(vec2 uv, vec2 px)`. */
  dibujo: string;
  uniformes: string[];
  texturas?: () => Promise<Record<string, { fuente: TexImageSource; unCanal?: boolean; mipmap?: boolean }>>;
  /** Valores de cada cuadro. Devolver `seguir` pide el siguiente. */
  paso: (r: Recorrido, ahora: number, dt: number) => { valores: Record<string, Valor>; seguir?: boolean };
  fija?: boolean;
  /** Ancho con que se sube la foto a la gráfica: solo se usa para dar luz. */
  anchoFoto?: number;
  alCambiar?: (viva: boolean) => void;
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

interface Vivo {
  lienzo: HTMLCanvasElement;
  gl: WebGL2RenderingContext;
  prog: Programa;
  texturas: { nombre: string; t: WebGLTexture }[];
  escala: number;
  marco: [number, number, number, number];
}

export function fotoViva(op: OpcionesFotoViva): () => void {
  if (!hayMovimiento()) return () => {};
  let vivo: Vivo | null = null;
  let creando = false;
  let fallo = false;
  let terminado = false;
  let ultimo: Recorrido | null = null;

  const acomodar = (v: Vivo) => {
    const ancho = op.caja.clientWidth;
    const alto = op.caja.clientHeight;
    v.escala = escalaLienzo(ancho, alto);
    const w = Math.max(1, Math.round(ancho * v.escala));
    const h = Math.max(1, Math.round(alto * v.escala));
    if (v.lienzo.width !== w || v.lienzo.height !== h) {
      v.lienzo.width = w;
      v.lienzo.height = h;
    }
    const c = op.caja.getBoundingClientRect();
    const i = op.img.getBoundingClientRect();
    v.marco = [
      (i.left - c.left) * v.escala,
      (i.top - c.top) * v.escala,
      i.width * v.escala,
      i.height * v.escala,
    ];
  };

  const soltar = () => {
    if (!vivo) return;
    for (const { t } of vivo.texturas) vivo.gl.deleteTexture(t);
    vivo.gl.getExtension("WEBGL_lose_context")?.loseContext();
    vivo.lienzo.remove();
    vivo = null;
    op.alCambiar?.(false);
  };

  const crear = async () => {
    creando = true;
    const lienzo = document.createElement("canvas");
    lienzo.className = "lienzo";
    lienzo.setAttribute("aria-hidden", "true");
    try {
      op.img.loading = "eager";
      await op.img.decode();
      const [mapa, extra] = await Promise.all([
        createImageBitmap(op.img, {
          colorSpaceConversion: "none",
          resizeWidth: op.anchoFoto ?? 1000,
          resizeQuality: "medium",
        }),
        op.texturas?.() ?? Promise.resolve({}),
      ]);
      const gl = abrirContexto(lienzo, false);
      if (!gl) throw new Error("Sin WebGL2");
      const nombres = Object.keys(extra);
      const prog = await crearPrograma(gl, VERT, cabeza + op.dibujo + cola, [
        "uRes",
        "uMarco",
        "uFoto",
        ...nombres,
        ...op.uniformes,
      ]);
      const texturas = [{ nombre: "uFoto", t: crearTextura(gl, mapa) }];
      mapa.close();
      for (const nombre of nombres) {
        // Una subida por cuadro para que el desplazamiento no se trabe.
        await new Promise((r) => requestAnimationFrame(r));
        const { fuente, unCanal, mipmap } = (extra as Record<string, { fuente: TexImageSource; unCanal?: boolean; mipmap?: boolean }>)[nombre];
        const t = crearTextura(gl, fuente, { unCanal });
        if (mipmap) {
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
          const an = gl.getExtension("EXT_texture_filter_anisotropic");
          if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
        }
        texturas.push({ nombre, t });
        if ("close" in fuente) fuente.close();
      }
      gl.bindVertexArray(gl.createVertexArray());
      if (terminado) {
        gl.getExtension("WEBGL_lose_context")?.loseContext();
        return;
      }
      vivo = { lienzo, gl, prog, texturas, escala: 1, marco: [0, 0, 1, 1] };
      acomodar(vivo);
      if (ultimo) dibujar(ultimo, performance.now(), 16);
      op.caja.append(lienzo);
      op.alCambiar?.(true);
      pedirCuadro();
    } catch (e) {
      // Se queda la foto normal. En desarrollo conviene saber por qué.
      fallo = true;
      if (process.env.NODE_ENV !== "production") console.warn("Foto sin animar:", e);
    } finally {
      creando = false;
    }
  };

  const dibujar = (r: Recorrido, ahora: number, dt: number): boolean => {
    const { valores, seguir } = op.paso(r, ahora, dt);
    if (!vivo) return false;
    const { gl, prog, lienzo, marco, texturas } = vivo;
    gl.viewport(0, 0, lienzo.width, lienzo.height);
    gl.disable(gl.BLEND);
    gl.useProgram(prog.programa);
    texturas.forEach(({ nombre, t }, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.uniform1i(prog.u[nombre], i);
    });
    gl.uniform2f(prog.u.uRes, lienzo.width, lienzo.height);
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
    return !!seguir;
  };

  const quitar = seguirRecorrido(
    op.escena,
    (r, ahora, dt) => {
      ultimo = r;
      const cerca = r.entrada > -1 && r.cerca;
      if (cerca && !vivo && !creando && !fallo) void crear();
      else if (!cerca && vivo && (r.entrada < -1.5 || !r.cerca)) soltar();
      if (!r.visible) {
        op.paso(r, ahora, dt);
        return false;
      }
      return dibujar(r, ahora, dt);
    },
    { fija: op.fija ?? false },
  );

  const observador = new ResizeObserver(() => {
    if (vivo) {
      acomodar(vivo);
      if (ultimo?.visible) dibujar(ultimo, performance.now(), 16);
    }
  });
  observador.observe(op.caja);
  observador.observe(op.img);

  return () => {
    terminado = true;
    quitar();
    observador.disconnect();
    soltar();
  };
}

