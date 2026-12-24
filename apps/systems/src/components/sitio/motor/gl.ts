/** Utilidades mínimas de WebGL2. Sin librerías: el sitio solo dibuja fotos y puntos. */

export interface Programa {
  programa: WebGLProgram;
  u: Record<string, WebGLUniformLocation | null>;
}

export function abrirContexto(lienzo: HTMLCanvasElement, profundidad: boolean) {
  return lienzo.getContext("webgl2", {
    alpha: true,
    antialias: false,
    depth: profundidad,
    stencil: false,
    premultipliedAlpha: true,
    powerPreference: "high-performance",
    preserveDrawingBuffer: false,
  });
}

/**
 * Compila sin bloquear. Pedir el resultado justo después de compilar detiene la
 * página hasta que el controlador termina, y eso se siente como un tirón.
 */
export async function crearPrograma(
  gl: WebGL2RenderingContext,
  vertices: string,
  fragmentos: string,
  uniformes: string[],
): Promise<Programa> {
  const paralelo = gl.getExtension("KHR_parallel_shader_compile");
  const sombreador = (tipo: number, fuente: string) => {
    const s = gl.createShader(tipo) as WebGLShader;
    gl.shaderSource(s, fuente);
    gl.compileShader(s);
    return s;
  };
  const v = sombreador(gl.VERTEX_SHADER, vertices);
  const f = sombreador(gl.FRAGMENT_SHADER, fragmentos);
  const programa = gl.createProgram() as WebGLProgram;
  gl.attachShader(programa, v);
  gl.attachShader(programa, f);
  gl.linkProgram(programa);

  if (paralelo) {
    while (!gl.isContextLost() && !gl.getProgramParameter(programa, paralelo.COMPLETION_STATUS_KHR)) {
      await new Promise((r) => setTimeout(r, 16));
    }
  }
  if (!gl.getProgramParameter(programa, gl.LINK_STATUS)) {
    const detalle =
      gl.getProgramInfoLog(programa) || gl.getShaderInfoLog(v) || gl.getShaderInfoLog(f) || "sin detalle";
    throw new Error(`No se pudo preparar el dibujo: ${detalle}`);
  }
  gl.deleteShader(v);
  gl.deleteShader(f);
  const u: Programa["u"] = {};
  for (const nombre of uniformes) u[nombre] = gl.getUniformLocation(programa, nombre);
  return { programa, u };
}

export function crearTextura(
  gl: WebGL2RenderingContext,
  fuente: TexImageSource,
  { unCanal = false, premultiplicar = false }: { unCanal?: boolean; premultiplicar?: boolean } = {},
): WebGLTexture {
  const t = gl.createTexture() as WebGLTexture;
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiplicar);
  if (unCanal) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, fuente);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, fuente);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

/** Descarga y decodifica fuera del hilo principal. */
export async function traerMapa(url: string): Promise<ImageBitmap> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`No llegó ${url}`);
  return createImageBitmap(await r.blob(), { colorSpaceConversion: "none" });
}

/** Tamaño del lienzo: nítido, pero sin pasar de lo que una gráfica modesta pinta a 60 cuadros. */
export function escalaLienzo(ancho: number, alto: number, tope = 2_300_000): number {
  return Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(tope / Math.max(1, ancho * alto)));
}
