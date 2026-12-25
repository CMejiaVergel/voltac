/** Utilidades mínimas de WebGL2. Sin librerías: el sitio solo dibuja fotos y dos equipos. */

export interface Programa {
  programa: WebGLProgram;
  u: Record<string, WebGLUniformLocation | null>;
}

export function abrirContexto(lienzo: OffscreenCanvas, profundidad = false, bordes = false): WebGL2RenderingContext {
  const gl = lienzo.getContext("webgl2", {
    alpha: true,
    antialias: bordes,
    depth: profundidad,
    stencil: false,
    premultipliedAlpha: true,
    powerPreference: "high-performance",
    preserveDrawingBuffer: false,
  });
  if (!gl) throw new Error("Sin WebGL2");
  return gl;
}

/** Compila sin quedarse esperando al controlador, para no detener lo que ya se está dibujando. */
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
  fuente: ImageBitmap,
  { unCanal = false, premultiplicar = false, mipmap = false }: { unCanal?: boolean; premultiplicar?: boolean; mipmap?: boolean } = {},
): WebGLTexture {
  const t = gl.createTexture() as WebGLTexture;
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiplicar);
  if (unCanal) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, fuente);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, fuente);
  if (mipmap) {
    gl.generateMipmap(gl.TEXTURE_2D);
    const an = gl.getExtension("EXT_texture_filter_anisotropic");
    if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  }
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mipmap ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  fuente.close();
  return t;
}

/** Trae una imagen. Si la página ya la bajó, se usa esa misma copia. */
export async function traerImagen(url: string, opciones: ImageBitmapOptions = {}): Promise<ImageBitmap> {
  const r = await fetch(url, { cache: "force-cache" });
  if (!r.ok) throw new Error(`No llegó ${url}`);
  return createImageBitmap(await r.blob(), { colorSpaceConversion: "none", ...opciones });
}

/** Cambia el tamaño del lienzo solo si hace falta: hacerlo borra lo dibujado. */
export function medirLienzo(gl: WebGL2RenderingContext, ancho: number, alto: number) {
  const { canvas } = gl;
  if (canvas.width !== ancho || canvas.height !== alto) {
    canvas.width = ancho;
    canvas.height = alto;
  }
  gl.viewport(0, 0, ancho, alto);
}
