/** Hilo de dibujo. Atiende un solo lienzo; ver `lienzo.ts`. */
import { abrirPared } from "../escenas/pared";
import { abrirGemelo } from "../escenas/gemelo";
import { abrirFoto } from "./pieza-foto";

type Dibujo = (estado: never) => void;
const PIEZAS: Record<string, (lienzo: OffscreenCanvas, datos: never) => Promise<Dibujo>> = {
  foto: abrirFoto,
  gemelo: abrirGemelo,
  pared: abrirPared,
};

interface Mensaje {
  abrir?: string;
  lienzo?: OffscreenCanvas;
  datos?: unknown;
  estado: object;
}

const avisar = (m: { fallo?: string }) => (self as unknown as { postMessage: (m: unknown) => void }).postMessage(m);
let dibujo: Dibujo | null = null;
let estado: object = {};
let pedido = false;

/** Un dibujo por cuadro con lo último que llegó: si la gráfica va lenta, no se acumula trabajo. */
function pedir() {
  if (pedido || !dibujo) return;
  pedido = true;
  requestAnimationFrame(() => {
    pedido = false;
    dibujo?.(estado as never);
  });
}

self.onmessage = async ({ data }: MessageEvent<Mensaje>) => {
  estado = { ...estado, ...data.estado };
  if (!data.abrir || !data.lienzo) return pedir();
  try {
    dibujo = await PIEZAS[data.abrir](data.lienzo, data.datos as never);
    dibujo(estado as never);
    avisar({});
  } catch (e) {
    avisar({ fallo: e instanceof Error ? e.message : String(e) });
  }
};
