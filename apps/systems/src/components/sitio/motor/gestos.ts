/**
 * Entiende la intención de quien mueve la página.
 *
 * Una rueda, un panel táctil y un dedo avisan de formas muy distintas. Un panel
 * táctil sigue mandando avisos más de un segundo después de levantar los dedos;
 * una rueda manda uno por cada golpe. Aquí todo se resume en lo mismo: la
 * persona quiso seguir o quiso devolverse. Cuánto movió la mano no importa.
 */
export type Sentido = 1 | -1;

export interface OyenteGestos {
  /** Un gesto completo: 1 hacia adelante, −1 hacia atrás. */
  alGesto: (sentido: Sentido) => void;
  /** Lo que lleva arrastrado el dedo mientras no alcanza a ser un gesto. */
  alArrastrar: (px: number) => void;
  /** Soltó sin llegar a pedir nada. */
  alSoltar: () => void;
  /** Al comienzo y al final: la primera o la última parada. */
  alExtremo: (sentido: Sentido) => void;
  /** Si en ese sentido debe moverse el navegador por su cuenta. */
  libre: (sentido: Sentido) => boolean;
  /** Milisegundos que lleva quieta en una parada; 0 si va en camino. */
  quieta: () => number;
}

/** Entre un aviso y otro de la misma mano no pasa más que esto. */
const PAUSA = 170;
const MINIMO_RUEDA = 8;
const MINIMO_DEDO = 24;
/** Girando la rueda sin parar se sigue a la próxima, pero después de alcanzar a verla. */
const SOSTENIDA = 620;

const promedio = (n: number[]) => n.reduce((a, b) => a + b, 0) / n.length;

/** Hay un campo de texto en uso. */
export function escribiendo(): boolean {
  const e = document.activeElement;
  return !!e && e.matches("textarea, select, input:not([type=range], [type=checkbox], [type=radio], [type=button])");
}

/**
 * Con el menú o el video abiertos, la página de atrás no se mueve. El video conserva
 * el dedo para sus controles, y un menú más alto que la pantalla, para recorrerse.
 */
function detras(e: Event): boolean {
  const abierto = document.querySelector("dialog[open]");
  if (!abierto) return false;
  const suyo = abierto.scrollHeight > abierto.clientHeight + 1 || (e.target instanceof Element && !!e.target.closest("video"));
  if (e.cancelable && !suyo) e.preventDefault();
  return true;
}

/** Lo que tiene su propio movimiento, o una página ampliada con los dedos. */
function ajeno(donde: EventTarget | null): boolean {
  if (document.querySelector("dialog[open]")) return true;
  const v = window.visualViewport;
  if (v && (v.scale > 1.05 || (escribiendo() && v.height < window.innerHeight * 0.8))) return true;
  return donde instanceof Element && !!donde.closest("input[type=range], [data-suelto]");
}

export function escucharGestos(op: OyenteGestos): () => void {
  /* ── Rueda y panel táctil ── */
  let ultimo = 0;
  let previa = 0;
  /** Avisa seguido y con fuerza variable: es un panel táctil, no una rueda. */
  let panel = false;
  let suma = 0;
  let dicho = false;
  /** Las últimas velocidades de esta mano, en píxeles por milisegundo. */
  let ritmo: number[] = [];
  /** Lo más rápido que ha ido, y lo más lento desde entonces. */
  let cumbre = 0;
  let valle = 0;

  const otraMano = () => {
    suma = cumbre = valle = 0;
    dicho = false;
    ritmo = [];
  };

  const rueda = (e: WheelEvent) => {
    if (e.ctrlKey || e.metaKey || detras(e) || ajeno(e.target)) return;
    const px = e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? window.innerHeight : 1);
    if (!px || Math.abs(e.deltaX) > Math.abs(px)) return;
    const sentido: Sentido = px > 0 ? 1 : -1;
    if (op.libre(sentido)) return otraMano();
    e.preventDefault();

    // La hora en que se movió la mano, no la hora en que la página alcanzó a enterarse.
    const hueco = e.timeStamp - ultimo;
    const fuerza = Math.abs(px);
    if (hueco < 45) panel ||= fuerza !== previa;
    else if (fuerza === previa) panel = false;
    ultimo = e.timeStamp;
    previa = fuerza;

    // Con la página ocupada, el navegador junta varios avisos en uno. Si a ese paso no
    // va más rápido que antes, es la misma inercia y no otro empujón.
    const iba = ritmo.length ? promedio(ritmo.slice(-4)) : 0;
    const juntos = panel && hueco < 1400 && fuerza / hueco <= 1.2 * iba && fuerza / hueco >= 0.2 * iba;
    if ((hueco > PAUSA && !juntos) || (suma && Math.sign(suma) !== sentido && fuerza >= 4)) otraMano();

    // La inercia solo pierde velocidad. Si ya venía cayendo y vuelve a subir, es otro empujón.
    const v = fuerza / (juntos ? hueco : Math.min(100, Math.max(8, hueco)));
    const va = [...ritmo.slice(-2), v].sort((x, y) => x - y)[ritmo.length > 1 ? 1 : 0];
    if (dicho && panel && valle < 0.6 * cumbre && va > 2 * valle && va > 0.4) otraMano();
    if (va > cumbre) cumbre = valle = va;
    else valle = Math.min(valle, va);

    suma += px;
    ritmo = [...ritmo.slice(-39), v];
    if (!dicho) {
      if (Math.abs(suma) < MINIMO_RUEDA) return;
      dicho = true;
      op.alGesto(sentido);
      return;
    }
    // Si no pierde velocidad, la mano sigue ahí.
    const hoy = promedio(ritmo.slice(-8));
    if (op.quieta() > SOSTENIDA && ritmo.length > 8 && hoy >= 0.92 * promedio(ritmo) && hoy > 0.5 * cumbre) {
      ritmo = [];
      op.alGesto(sentido);
    }
  };

  /* ── Dedo ── */
  let dedo: { x: number; y: number; t: number; toma: "" | "guia" | "otro"; dicho: boolean } | null = null;

  const toca = (e: TouchEvent) => {
    const t = e.touches[0];
    dedo = e.touches.length === 1 && !ajeno(e.target) ? { x: t.clientX, y: t.clientY, t: performance.now(), toma: "", dicho: false } : null;
  };
  const arrastra = (e: TouchEvent) => {
    if (detras(e)) return;
    if (!dedo || dedo.toma === "otro") return;
    if (e.touches.length > 1) {
      dedo.toma = "otro";
      op.alSoltar();
      return;
    }
    const dx = dedo.x - e.touches[0].clientX;
    const dy = dedo.y - e.touches[0].clientY;
    const sentido: Sentido = dy > 0 ? 1 : -1;
    if (!dedo.toma) {
      if (Math.abs(dx) + Math.abs(dy) < 2) return;
      dedo.toma = Math.abs(dx) > Math.abs(dy) * 1.2 || op.libre(sentido) ? "otro" : "guia";
      if (dedo.toma === "otro") return;
    }
    if (e.cancelable) e.preventDefault();
    if (dedo.dicho) return;
    if (Math.abs(dy) >= MINIMO_DEDO) {
      dedo.dicho = true;
      op.alGesto(sentido);
    } else op.alArrastrar(dy);
  };
  const suelta = (e: TouchEvent) => {
    if (dedo?.toma === "guia" && !dedo.dicho) {
      const dy = dedo.y - (e.changedTouches[0]?.clientY ?? dedo.y);
      // Un toque corto y rápido también es un gesto.
      if (Math.abs(dy) >= 12 && performance.now() - dedo.t < 260) op.alGesto(dy > 0 ? 1 : -1);
      else op.alSoltar();
    }
    dedo = null;
  };

  /* ── Teclado ── */
  const tecla = (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || ajeno(e.target)) return;
    const en = e.target instanceof Element ? e.target : null;
    if (en?.closest("input, textarea, select, [contenteditable=true]")) return;
    if (e.key === " " && en?.closest("button, a, summary, [role=button]")) return;
    const sentido: Sentido | 0 =
      e.key === "ArrowDown" || e.key === "PageDown" || (e.key === " " && !e.shiftKey)
        ? 1
        : e.key === "ArrowUp" || e.key === "PageUp" || (e.key === " " && e.shiftKey)
          ? -1
          : 0;
    if (sentido) {
      if (op.libre(sentido)) return;
      e.preventDefault();
      if (!e.repeat || op.quieta() > SOSTENIDA) op.alGesto(sentido);
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      op.alExtremo(e.key === "End" ? 1 : -1);
    }
  };

  window.addEventListener("wheel", rueda, { passive: false });
  window.addEventListener("touchstart", toca, { passive: true });
  window.addEventListener("touchmove", arrastra, { passive: false });
  window.addEventListener("touchend", suelta, { passive: true });
  window.addEventListener("touchcancel", suelta, { passive: true });
  window.addEventListener("keydown", tecla);
  return () => {
    window.removeEventListener("wheel", rueda);
    window.removeEventListener("touchstart", toca);
    window.removeEventListener("touchmove", arrastra);
    window.removeEventListener("touchend", suelta);
    window.removeEventListener("touchcancel", suelta);
    window.removeEventListener("keydown", tecla);
  };
}
