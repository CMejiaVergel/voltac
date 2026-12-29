import type { DatosCaldera, EstadoCaldera } from "../articulo/interactivos/caldera3d";
import type { DatosParque, EstadoParque } from "../articulo/interactivos/parque3d";
import type { DatosTaller, EstadoTaller } from "../articulo/interactivos/taller3d";
import type { DatosFoto, EstadoFoto } from "./pieza-foto";
import type { DatosMotor, EstadoMotor } from "../escenas/motor3d";
import type { DatosPared, EstadoPared } from "../escenas/pared";
import type { DatosValvula, EstadoValvula } from "../vistazos/valvula3d";

/**
 * Lienzos que se dibujan en su propio hilo.
 *
 * Abrir un contexto gráfico, decodificar una foto o subirla a la tarjeta obliga
 * a esperar. Si esa espera ocurre en el hilo de la página, el desplazamiento se
 * siente trabado justo cuando aparece algo nuevo. Aquí cada escena tiene su
 * hilo: la página solo le avisa cómo va y sigue de largo.
 */
export interface Piezas {
  foto: [DatosFoto, EstadoFoto];
  motor: [DatosMotor, EstadoMotor];
  pared: [DatosPared, EstadoPared];
  valvula: [DatosValvula, EstadoValvula];
  caldera: [DatosCaldera, EstadoCaldera];
  parque: [DatosParque, EstadoParque];
  taller: [DatosTaller, EstadoTaller];
}
export type Clase = keyof Piezas;

export interface Lienzo<C extends Clase> {
  elemento: HTMLCanvasElement;
  /** Se cumple con el primer dibujo. Falla si el equipo no puede dibujar. */
  listo: Promise<void>;
  /** Solo hace falta mandar lo que cambió. */
  mandar: (cambio: Partial<Piezas[C][1]>) => void;
  cerrar: () => void;
}

export function puedeDibujar(): boolean {
  return typeof Worker !== "undefined" && "transferControlToOffscreen" in HTMLCanvasElement.prototype;
}

export function abrirLienzo<C extends Clase>(
  clase: C,
  datos: Piezas[C][0],
  primero: Partial<Piezas[C][1]> = {},
  traspasar: Transferable[] = [],
  /** Los modelos de los artículos van en otro hilo: así el inicio no baja lo que no usa. */
  crear: () => Worker = () => new Worker(new URL("./taller.ts", import.meta.url), { type: "module" }),
): Lienzo<C> {
  const elemento = document.createElement("canvas");
  elemento.className = "lienzo";
  elemento.setAttribute("aria-hidden", "true");
  const lienzo = elemento.transferControlToOffscreen();
  const taller = crear();
  let abierto = true;

  const listo = new Promise<void>((bien, mal) => {
    taller.onmessage = ({ data }: MessageEvent<{ fallo?: string }>) =>
      data.fallo ? mal(new Error(data.fallo)) : bien();
    taller.onerror = (e) => mal(new Error(e.message || "No abrió el taller"));
  });
  taller.postMessage({ abrir: clase, lienzo, datos, estado: primero }, [lienzo, ...traspasar]);

  return {
    elemento,
    listo,
    mandar: (cambio) => {
      if (abierto) taller.postMessage({ estado: cambio });
    },
    cerrar: () => {
      abierto = false;
      // Al terminar el hilo se liberan de una vez el contexto y sus texturas.
      taller.terminate();
      elemento.remove();
    },
  };
}

/** Espera a que la `<img>` haya elegido y bajado su archivo, sin decodificarla aquí. */
export function archivoDe(img: HTMLImageElement): Promise<string> {
  img.loading = "eager";
  if (img.complete && img.naturalWidth) return Promise.resolve(img.currentSrc || img.src);
  return new Promise((bien, mal) => {
    img.addEventListener("load", () => bien(img.currentSrc || img.src), { once: true });
    img.addEventListener("error", () => mal(new Error("No llegó la foto")), { once: true });
  });
}

/** Dirección completa: dentro del taller las rutas relativas no apuntan al sitio. */
export function direccion(ruta: string): string {
  return new URL(ruta, window.location.href).href;
}

/** Tamaño del lienzo: nítido, pero sin pasar de lo que una gráfica modesta pinta a 60 cuadros. */
export function escalaLienzo(ancho: number, alto: number, tope = 2_300_000): number {
  return Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(tope / Math.max(1, ancho * alto)));
}
