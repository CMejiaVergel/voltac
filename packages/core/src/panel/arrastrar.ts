/**
 * En el celular las ventanas suben desde abajo y se cierran como en una aplicación:
 * arrastrándolas por la cabecera.
 *
 * No sabe nada de cada ventana. Al soltarla abajo oprime su botón de cerrar (`data-cerrar`),
 * así que pasa exactamente lo mismo que al tocar la equis. La cabecera lleva
 * `touch-action: none`: el dedo que empieza ahí mueve la ventana y no la página.
 */
export function arrastrarHojas(raiz: HTMLElement): () => void {
  const celular = window.matchMedia("(max-width: 767px)");
  let hoja: HTMLElement | null = null;
  let desde = 0;
  let baja = 0;
  let antes = 0;
  let rapidez = 0;

  const empezar = (e: TouchEvent) => {
    const punto = e.target as Element;
    if (!celular.matches || e.touches.length > 1 || punto.closest("button, a, input, select, textarea")) return;
    hoja = punto.closest(".pnl-hoja-cab")?.closest<HTMLElement>(".pnl-hoja") ?? null;
    if (!hoja) return;
    desde = e.touches[0].clientY;
    baja = rapidez = 0;
    antes = e.timeStamp;
    hoja.style.transition = "none";
  };

  const mover = (e: TouchEvent) => {
    if (!hoja) return;
    const nueva = Math.max(0, e.touches[0].clientY - desde);
    rapidez = (nueva - baja) / Math.max(1, e.timeStamp - antes);
    baja = nueva;
    antes = e.timeStamp;
    hoja.style.translate = `0 ${baja}px`;
  };

  const soltar = () => {
    const h = hoja;
    hoja = null;
    if (!h) return;
    h.style.transition = "translate 0.3s cubic-bezier(0.22, 1, 0.36, 1)";
    const limpiar = () => ["translate", "transition"].forEach((p) => h.style.removeProperty(p));
    if (baja < 110 && rapidez < 0.55) {
      h.style.translate = "0 0";
      window.setTimeout(limpiar, 320);
      return;
    }
    h.style.translate = "0 105%";
    window.setTimeout(() => {
      h.querySelector<HTMLElement>("[data-cerrar]")?.click();
      limpiar();
    }, 200);
  };

  raiz.addEventListener("touchstart", empezar, { passive: true });
  raiz.addEventListener("touchmove", mover, { passive: true });
  raiz.addEventListener("touchend", soltar);
  raiz.addEventListener("touchcancel", soltar);
  return () => {
    raiz.removeEventListener("touchstart", empezar);
    raiz.removeEventListener("touchmove", mover);
    raiz.removeEventListener("touchend", soltar);
    raiz.removeEventListener("touchcancel", soltar);
  };
}
