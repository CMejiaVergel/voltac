/**
 * Lo que hace cualquier hilo de dibujo: recibe un lienzo, lo abre con la pieza que le piden y
 * dibuja lo último que le mandaron. Atiende un solo lienzo; ver `lienzo.ts`.
 */
type Dibujo = (estado: never) => void;
type Abrir = (lienzo: OffscreenCanvas, datos: never) => Promise<Dibujo>;

interface Mensaje {
  abrir?: string;
  lienzo?: OffscreenCanvas;
  datos?: unknown;
  estado: object;
}

export function atender(piezas: Record<string, Abrir>) {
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
      dibujo = await piezas[data.abrir](data.lienzo, data.datos as never);
      dibujo(estado as never);
      avisar({});
    } catch (e) {
      avisar({ fallo: e instanceof Error ? e.message : String(e) });
    }
  };
}
