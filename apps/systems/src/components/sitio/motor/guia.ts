import { useSyncExternalStore } from "react";
import { JORNADA } from "@/content/jornada";
import { RECORRIDO, type Parada } from "@/content/recorrido";
import { alPrincipio, curva, mezcla, pedirCuadro } from "./cuadro";
import { escribiendo, escucharGestos, type Sentido } from "./gestos";
import { ANGOSTA, GUIADA, cabeGuiada } from "./modo";

/**
 * Quien lleva a la persona por el inicio.
 *
 * La página está hecha de paradas, cada una de una pantalla exacta. Un gesto
 * corto, una tecla o el botón de la guía piden la siguiente, y de ahí en
 * adelante el movimiento va por su cuenta, completo y a su propio ritmo. Nada
 * se queda a medio camino: si algo más mueve la página (la barra lateral, una
 * búsqueda en el navegador), al soltar se acomoda en la parada más cercana.
 *
 * Todo viaje es a la parada de al lado, aunque el destino quede lejos: las
 * escenas de por medio se quitan antes de salir y vuelven al llegar. Con eso, a
 * quien escoge una pregunta la página le muestra solo su camino.
 *
 * El desplazamiento es el de verdad, no uno imitado: los enlaces, el botón de
 * volver y los lectores de pantalla funcionan como en cualquier página.
 */
export interface Lugar extends Parada {
  escena: string;
  /** Número de parada dentro de su escena. */
  k: number;
}

export interface Guia {
  /** Va por paradas. Si no, se lee de corrido. */
  guiada: boolean;
  /** El camino completo, según la pregunta escogida. */
  lugares: readonly Lugar[];
  /** Dónde está, o hacia dónde va. */
  lugar: number;
  /** La solución con la que la persona se identificó. */
  tema: string | null;
}

/** Cómo va una escena, para quien la dibuja. */
export interface Avance {
  /** En paradas: de −1 a 0 mientras llega, 1 en la segunda, y ahí se queda al irse. */
  paso: number;
  /** De 0 a 1 mientras la tapa la siguiente. */
  sale: number;
  /** Pantallas que faltan para verla; negativo si ya quedó atrás. */
  falta: number;
  visible: boolean;
  /** La parada que se está leyendo, o −1. */
  k: number;
}
type Oyente = (a: Avance, ahora: number, dt: number) => boolean | void;

export interface Destino {
  escena: string;
  k?: number;
  /** Con qué solución sigue el camino. Sin decirlo, se queda la que iba. */
  tema?: string | null;
  /** Llegó con el teclado: la lectura también tiene que pasar allá. */
  foco?: boolean;
}

interface Panel {
  el: HTMLElement;
  en: number[];
  /** Qué parte del viaje espera para entrar. */
  desde?: number;
  ve: boolean | null;
}
interface Puesta {
  id: string;
  el: HTMLElement;
  cuerpo: HTMLElement | null;
  /** Cuántas paradas tiene en total. */
  total: number;
  /** Cuántas están puestas ahora, y desde cuál. Con 0 no está en la página. */
  n: number;
  primera: number;
  arriba: number;
  paneles: Panel[];
  corrida: number;
  avance: Avance;
}
interface Viaje {
  o: Lugar;
  d: Lugar;
  sentido: Sentido | 0;
  de: number;
  a: number;
  t: number;
  dura: number;
  ritmo: number;
  meta: number;
  curva: (t: number) => number;
  y: number;
  /** Cuánto lleva, de 0 a 1, ya con la curva. */
  e: number;
  leido: number;
  /** Cómo estaba todo antes de salir, por si se devuelve. */
  antes: Guia;
  foco?: boolean;
}

const SOLUCIONES = new Set(JORNADA.filter((m) => m.slug).map((m) => m.id));

/** Entre escenas arranca rápido y frena largo. Dentro de una, como una cámara. */
const PASE = curva(0.42, 0, 0.14, 1);
const CAMARA = curva(0.45, 0.02, 0.2, 1);
/** Para retomar algo que ya venía andando. */
const RETOMA = curva(0.2, 0.45, 0.2, 1);
const PRISA = 2.3;

const INICIAL: Guia = { guiada: false, lugares: [], lugar: 0, tema: null };

let estado = INICIAL;
let raiz: HTMLElement | null = null;
let puestas: Puesta[] = [];
let alto = 1;
let final = 0;
let pos = 0;
let sucio = true;
let viaje: Viaje | null = null;
let pendiente: Destino | null = null;
let arrastrando = false;
let llegada = 0;
let conTeclado = -Infinity;
const suscritos = new Set<() => void>();
const oyentes = new Map<HTMLElement, Set<Oyente>>();
const delDia = new Set<(momento: number, minutos: number) => void>();

/* ── Lo que consultan los demás ───────────────────────────────────── */

const suscribir = (f: () => void) => {
  suscritos.add(f);
  return () => {
    suscritos.delete(f);
  };
};

function publicar(cambio: Partial<Guia>) {
  estado = { ...estado, ...cambio };
  suscritos.forEach((f) => f());
}

export function useGuia<T>(leer: (g: Guia) => T): T {
  return useSyncExternalStore(
    suscribir,
    () => leer(estado),
    () => leer(INICIAL),
  );
}

export const useGuiada = () => useGuia((g) => g.guiada);

/** Si se está leyendo (o ya viene en camino) esa parada. */
export function useAqui(escena: string, ...paradas: number[]): boolean {
  return useGuia((g) => {
    const l = g.lugares[g.lugar];
    return !!l && l.escena === escena && paradas.includes(l.k);
  });
}

/** Avisa a una escena cómo va, mientras la página esté guiada. */
export function seguirEscena(el: HTMLElement, alAvanzar: Oyente): () => void {
  const grupo = oyentes.get(el) ?? new Set<Oyente>();
  oyentes.set(el, grupo.add(alAvanzar));
  sucio = true;
  pedirCuadro();
  return () => {
    grupo.delete(alAvanzar);
    if (!grupo.size) oyentes.delete(el);
  };
}

/** Una escena cambió de tinta sin moverse: que la cabecera se entere. */
export function refrescarTinta() {
  sucio = true;
  pedirCuadro();
}

/** Avisa por dónde va el día: posición en `JORNADA` (con decimales) y minutos. */
export function seguirDia(alMover: (momento: number, minutos: number) => void): () => void {
  delDia.add(alMover);
  sucio = true;
  pedirCuadro();
  return () => {
    delDia.delete(alMover);
  };
}

/* ── El camino ────────────────────────────────────────────────────── */

function rutaDe(tema: string | null): Lugar[] {
  const angosta = window.matchMedia(ANGOSTA).matches;
  return RECORRIDO.filter((e) => !tema || e.id === tema || !SOLUCIONES.has(e.id)).flatMap(({ id, paradas }) =>
    paradas.filter((p) => angosta || !p.angosta).map((p, k) => ({ ...p, escena: id, k })),
  );
}

const actual = () => estado.lugares[estado.lugar];
const puestaDe = (id: string) => puestas.find((p) => p.id === id);

function altura(l: Lugar): number {
  const p = puestaDe(l.escena);
  // Hacia arriba: con medios píxeles asomaría el borde de la anterior.
  return p ? Math.min(final, Math.ceil(p.arriba + (l.k - p.primera) * alto - 0.05)) : 0;
}

/** Una dirección de la página, como `#planta`, dicha en paradas. */
function destinoDe(ancla: string): Destino | null {
  if (ancla === "preguntas" || ancla === "servicios") return { escena: "portada", k: 1 };
  return RECORRIDO.some((e) => e.id === ancla) ? { escena: ancla } : null;
}

/* ── Medidas ──────────────────────────────────────────────────────── */

const numeros = (t?: string) => (t ?? "").split(" ").filter(Boolean).map(Number);

/** Busca las escenas y lo que muestra cada una. */
function reconocer() {
  const angosta = window.matchMedia(ANGOSTA).matches;
  puestas = RECORRIDO.flatMap(({ id, paradas }) => {
    const el = id === "noche" ? raiz!.querySelector<HTMLElement>(".pie") : document.getElementById(id);
    if (!el) return [];
    const total = paradas.filter((p) => angosta || !p.angosta).length;
    const previa = puestas.find((p) => p.el === el);
    return [
      {
        id,
        el,
        cuerpo: el.querySelector<HTMLElement>(".etapa__cuerpo"),
        total,
        n: total,
        primera: 0,
        arriba: 0,
        paneles: [...el.querySelectorAll<HTMLElement>("[data-en]")].map((p) => ({
          el: p,
          en: numeros(angosta ? (p.dataset.cel ?? p.dataset.en) : p.dataset.en),
          desde: p.dataset.desde ? Number(p.dataset.desde) : undefined,
          ve: previa?.paneles.find((x) => x.el === p)?.ve ?? null,
        })),
        corrida: previa?.corrida ?? 0,
        avance: previa?.avance ?? { paso: -9, sale: 0, falta: 9, visible: false, k: -1 },
      },
    ];
  });
}

function medir() {
  if (!raiz) return;
  const y = window.scrollY;
  alto = raiz.querySelector<HTMLElement>(".etapa")?.getBoundingClientRect().height || window.innerHeight;
  final = document.documentElement.scrollHeight - window.innerHeight;
  for (const p of puestas) if (p.n) p.arriba = p.el.getBoundingClientRect().top + y;
  sucio = true;
}

/**
 * Pone en la página las escenas del camino. Para un viaje deja solo la parada de
 * la que sale y la parada a la que va, una junto a la otra. Lo que se está
 * viendo no cambia de lugar.
 */
function armar(o?: Lugar, d?: Lugar) {
  const ruta = new Set(estado.lugares.map((l) => l.escena));
  const i = o ? puestas.findIndex((p) => p.id === o.escena) : -1;
  const j = d ? puestas.findIndex((p) => p.id === d.escena) : -1;
  const [a, b] = [Math.min(i, j), Math.max(i, j)];
  let cambio = false;
  puestas.forEach((p, s) => {
    let [primera, n] = ruta.has(p.id) ? [0, p.total] : [0, 0];
    if (o && d && i !== j) {
      if (s === i) [primera, n] = [o.k, 1];
      else if (s === j) [primera, n] = [d.k, 1];
      else if (s > a && s < b) n = 0;
    }
    if (primera === p.primera && n === p.n) return;
    cambio = true;
    p.primera = primera;
    p.n = n;
    p.el.toggleAttribute("data-fuera", !n);
    if (n === p.total) p.el.style.removeProperty("--n");
    else p.el.style.setProperty("--n", String(n || 1));
  });
  if (!cambio) return;
  medir();
  poner(altura(o ?? actual()));
  pos = window.scrollY;
}

/** Si ya son vecinas no hay nada que quitar de por medio. */
function vecinas(o: Lugar, d: Lugar): boolean {
  const p = puestaDe(o.escena);
  const q = puestaDe(d.escena);
  return !!p?.n && !!q?.n && Math.abs(Math.abs(altura(d) - altura(o)) - alto) < 3;
}

/* ── Mirar: qué se ve de cada escena ──────────────────────────────── */

/** Al salir, lo que no sigue se va de una vez; lo que llega espera a que haya espacio. */
function mostrar(p: Puesta, de: number, a: number, e = 1, umbral = 0) {
  for (const panel of p.paneles) {
    // Al devolverse, todo espera por igual: lo que estaba apenas se está yendo.
    const k = e >= (a > de ? (panel.desde ?? umbral) : umbral) ? a : de;
    const ve = k >= 0 && panel.en.includes(k) && panel.en.includes(a);
    if (ve === panel.ve) continue;
    panel.ve = ve;
    panel.el.dataset.ve = ve ? "si" : "no";
  }
  const k = e >= umbral ? a : de;
  if (p.avance.k === k) return;
  p.avance.k = k;
  if (k < 0) delete p.el.dataset.paso;
  else p.el.dataset.paso = String(k);
}

function mirar(ahora: number, dt: number): boolean {
  const cambio = sucio;
  sucio = false;
  let seguir = false;
  if (cambio && raiz) {
    const v = viaje;
    const linea = pos + 34;
    let tinta = "";
    let hoy: Puesta | null = null;
    let sigue: Puesta | null = null;
    for (const p of puestas) {
      const a = p.avance;
      if (!p.n) {
        a.falta = 9;
        a.visible = false;
        mostrar(p, -1, -1);
        continue;
      }
      const x = (pos - p.arriba) / alto;
      a.paso = p.primera + Math.min(p.n - 1, Math.max(p.primera ? 0 : -1, x));
      a.sale = Math.min(1, Math.max(0, x - (p.n - 1)));
      a.visible = x > -1 && x < p.n;
      a.falta = x < -1 ? -1 - x : x > p.n ? p.n - x : 0;

      const suya = v?.o.escena === p.id;
      const llega = v?.d.escena === p.id;
      if (v && suya && llega) mostrar(p, v.o.k, v.d.k, v.e, 0.4);
      else if (v && llega) mostrar(p, -1, v.d.k, v.e, 0.46);
      else if (v && suya) mostrar(p, v.o.k, v.o.k);
      else if (v) mostrar(p, -1, -1);
      else {
        const k = Math.min(p.n - 1, Math.max(0, Math.round(x)));
        mostrar(p, -1, Math.abs(x - k) < 0.5 ? p.primera + k : -1);
      }

      // Al irse, la escena sube más despacio que la que la tapa.
      if (p.cuerpo && a.sale !== p.corrida) {
        p.corrida = a.sale;
        p.cuerpo.style.transform = a.sale ? `translate3d(0, ${(a.sale * alto * 0.32).toFixed(1)}px, 0)` : "";
      }
      if (p.arriba <= linea) {
        const tintas = (p.el.dataset.tintas ?? "").split(" ");
        tinta = tintas[Math.max(0, a.k)] || tintas[0] || "clara";
      }
      if (p.arriba <= pos + 1) hoy = p;
      else sigue ??= p;
    }
    if (raiz.dataset.tinta !== tinta) raiz.dataset.tinta = tinta;
    if (hoy) {
      const x = Math.max(0, (pos - hoy.arriba) / alto);
      const ultima = (hoy.primera + hoy.n - 1) / hoy.total;
      const parte = x <= hoy.n - 1 ? (hoy.primera + x) / hoy.total : mezcla(ultima, 1, Math.min(1, x - hoy.n + 1));
      const i = JORNADA.findIndex((m) => m.id === hoy!.id);
      const j = sigue ? JORNADA.findIndex((m) => m.id === sigue!.id) : i;
      delDia.forEach((f) => f(mezcla(i, j, parte), mezcla(JORNADA[i].minutos, JORNADA[j].minutos, parte)));
    }
  }
  for (const p of puestas) {
    if (!cambio && !p.avance.visible) continue;
    oyentes.get(p.el)?.forEach((f) => {
      if (f(p.avance, ahora, dt)) seguir = true;
    });
  }
  return seguir;
}

/* ── Mover ────────────────────────────────────────────────────────── */

function poner(y: number) {
  window.scrollTo({ top: y, behavior: "instant" });
}

function pasoDeCuadro(ahora: number, dt: number): boolean {
  if (!estado.guiada) return false;
  const v = viaje;
  if (v) {
    if (Math.abs(window.scrollY - v.leido) > 4 && ahora - conTeclado > 500) {
      // Otra cosa movió la página en pleno viaje: manda ella.
      viaje = null;
      sucio = true;
      ajeno();
    } else {
      v.ritmo += (v.meta - v.ritmo) * (1 - Math.exp(-dt / 80));
      v.t += dt * v.ritmo;
      const p = Math.min(1, v.t / v.dura);
      v.e = v.curva(p);
      v.y = mezcla(v.de, v.a, v.e);
      poner(v.y);
      v.leido = window.scrollY;
      sucio = true;
      if (p >= 1) llegar(ahora);
    }
  }
  const y = viaje ? viaje.y : window.scrollY;
  if (y !== pos) {
    pos = y;
    sucio = true;
  }
  const seguir = mirar(ahora, dt);
  return !!viaje || seguir;
}

function viajar(o: Lugar, d: Lugar, op: { dura?: number; antes?: Guia; foco?: boolean } = {}) {
  const retoma = !!viaje;
  const de = window.scrollY;
  const a = altura(d);
  const sentido = Math.sign(a - altura(o)) as Sentido | 0;
  const trecho = Math.abs(a - de) / alto;
  // Volver dura menos: ese camino ya se vio.
  const suya = sentido < 0 ? o.dura * 0.68 : d.dura;
  viaje = {
    o,
    d,
    sentido,
    de,
    a,
    t: 0,
    dura: op.dura ?? (retoma ? Math.max(380, suya * 0.8 * Math.min(1, trecho)) : suya),
    ritmo: 1,
    meta: 1,
    curva: retoma || op.dura ? RETOMA : o.escena === d.escena ? CAMARA : PASE,
    y: de,
    e: 0,
    leido: de,
    antes: op.antes ?? estado,
    foco: op.foco,
  };
  sucio = true;
  pedirCuadro();
}

function llegar(ahora: number) {
  const { d, foco } = viaje!;
  viaje = null;
  llegada = ahora;
  armar();
  recordar();
  if (foco) {
    const cual = d.escena === "portada" ? ["h1", "#preguntas h2"][d.k] : "h2";
    const titulo = puestaDe(d.escena)?.el.querySelector<HTMLElement>(cual);
    titulo?.setAttribute("tabindex", "-1");
    titulo?.focus({ preventScroll: true });
  }
  const sigue = pendiente;
  pendiente = null;
  if (sigue) ir(sigue);
  else alistar();
}

/** Guarda la parada en el historial: al volver de otra página se retoma ahí. */
function recordar() {
  const { escena, k } = actual();
  const { hash, pathname, search } = window.location;
  const sobra = hash && destinoDe(hash.slice(1))?.escena !== escena;
  window.history.replaceState({ ...window.history.state, recorrido: { escena, k, tema: estado.tema } }, "", sobra ? pathname + search : undefined);
}

let alistando = 0;

/** Deja listo lo que sigue mientras se lee lo de ahora. */
function alistar() {
  window.clearTimeout(alistando);
  alistando = window.setTimeout(() => {
    if (viaje || !estado.guiada) return;
    for (let j = 1; j <= 3; j++) {
      const l = estado.lugares[estado.lugar + j];
      if (l) void preparar(l.escena);
    }
    // Después de que termine de entrar lo de ahora.
    alistando = window.setTimeout(dibujar, Math.max(840, 2000 - performance.now()));
  }, 260);
}

/**
 * La primera vez que algo aparece, la gráfica se toma un momento en prepararlo:
 * si la página va andando, se nota el tirón. Por eso lo de la próxima parada se
 * dibuja antes, sin que se vea. Lo que ya se ve conserva su capa hasta irse.
 */
function dibujar() {
  if (viaje || !estado.guiada) return;
  const l = estado.lugares[estado.lugar + 1];
  for (const p of puestas) {
    const sigue = !!l && !!p.n && p.id === l.escena;
    for (const panel of p.paneles) panel.el.toggleAttribute("data-cerca", !!panel.ve || (sigue && panel.en.includes(l.k)));
  }
}

function preparar(id: string): Promise<unknown> {
  const el = puestaDe(id)?.el;
  if (!el) return Promise.resolve();
  if (el.dataset.luego === "") el.dataset.luego = "listo";
  return Promise.all(
    [...el.querySelectorAll("img")].map((img) => {
      img.loading = "eager";
      return img.decode().catch(() => undefined);
    }),
  );
}

const pausa = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));

/** Va a una parada, esté donde esté. */
export function ir(destino: Destino) {
  if (!estado.guiada) return;
  if (viaje) {
    // Termina rápido lo que iba y sigue con esto.
    viaje.meta = PRISA;
    pendiente = destino;
    return;
  }
  const { escena, k = 0 } = destino;
  const pedido = destino.tema === undefined ? estado.tema : destino.tema;
  const tema = escena === "portada" || (pedido && SOLUCIONES.has(escena) && pedido !== escena) ? null : pedido;
  const lugares = tema === estado.tema ? estado.lugares : rutaDe(tema);
  const lugar = lugares.findIndex((l) => l.escena === escena && l.k === k);
  if (lugar < 0) return;
  const o = actual();
  const d = lugares[lugar];
  const antes = estado;
  publicar({ lugares, lugar, tema });
  if (o.escena === d.escena && o.k === d.k) {
    armar();
    recordar();
    return;
  }
  const salir = () => {
    if (o.escena !== d.escena && !vecinas(o, d)) armar(o, d);
    viajar(o, d, { antes, foco: destino.foco });
  };
  const lejos = Math.abs(puestas.findIndex((p) => p.id === o.escena) - puestas.findIndex((p) => p.id === d.escena)) > 1;
  if (!lejos) return salir();
  // Un salto puede llegar a una foto que nadie había pedido: se le da un momento.
  const pide = estado;
  void Promise.race([preparar(escena), pausa(420)]).then(() => {
    if (estado === pide && !viaje) salir();
  });
}

export function avanzar(sentido: Sentido) {
  if (!estado.guiada) return;
  if (viaje) {
    const v = viaje;
    // El mismo gesto otra vez: tiene prisa. Al contrario: se devuelve.
    if (v.sentido === sentido) {
      if (v.e > 0.06) v.meta = PRISA;
    } else if (v.sentido) {
      const { lugares, lugar, tema } = v.antes;
      const antes = estado;
      publicar({ lugares, lugar, tema });
      viajar(v.d, v.o, { antes });
    }
    return;
  }
  const l = estado.lugares[estado.lugar + sentido];
  if (l) ir({ escena: l.escena, k: l.k });
}

/* ── Cuando la mueve otro ─────────────────────────────────────────── */

let reloj = 0;

function ajeno() {
  window.clearTimeout(reloj);
  reloj = window.setTimeout(asentar, "onscrollend" in window ? 900 : 190);
}

/** Termina en la parada más cercana de las que están puestas. */
function asentar() {
  window.clearTimeout(reloj);
  if (!estado.guiada || viaje || arrastrando || escribiendo()) return;
  const y = window.scrollY;
  let mejor: Lugar | null = null;
  let lejos = Infinity;
  for (const l of estado.lugares) {
    const p = puestaDe(l.escena);
    if (!p || l.k < p.primera || l.k >= p.primera + p.n) continue;
    const d = Math.abs(altura(l) - y);
    if (d < lejos) [mejor, lejos] = [l, d];
  }
  if (!mejor) return;
  // El pie puede ser más alto que la pantalla: ahí cualquier punto está bien.
  if (mejor.escena === "noche" && y > altura(mejor)) lejos = 0;
  const o = actual();
  const tema = mejor.escena === "portada" ? null : estado.tema;
  const lugares = tema === estado.tema ? estado.lugares : rutaDe(tema);
  const lugar = lugares.findIndex((l) => l.escena === mejor!.escena && l.k === mejor!.k);
  if (lugar !== estado.lugar || tema !== estado.tema) publicar({ lugares, lugar, tema });
  if (lejos < 2) {
    armar();
    if (o !== actual()) alistar();
    recordar();
    return;
  }
  viajar(mejor, mejor, { dura: 320 + (lejos / alto) * 620 });
}

/* ── Encendido ────────────────────────────────────────────────────── */

export function montarGuia(sitio: HTMLElement): () => void {
  raiz = sitio;
  const limpiar: (() => void)[] = [];
  const oir = (donde: EventTarget, que: string, f: EventListener, op?: AddEventListenerOptions) => {
    donde.addEventListener(que, f, op);
    limpiar.push(() => donde.removeEventListener(que, f, op));
  };

  /** La escena que se está leyendo cuando la página va de corrido. */
  const leyendo = (): Destino => {
    const mitad = window.innerHeight / 2;
    const e = [...sitio.querySelectorAll<HTMLElement>(".escena, .pie")].find((x) => x.getBoundingClientRect().bottom > mitad);
    return { escena: e?.id ?? "portada" };
  };

  const encender = (deCorrido = false) => {
    const recuerdo = window.history.state?.recorrido as Destino | undefined;
    // Al volver de otra página se retoma la parada guardada: la altura que trae el
    // navegador todavía es la de la página de la que viene.
    const inicio = deCorrido ? leyendo() : (recuerdo ?? destinoDe(decodeURIComponent(window.location.hash.slice(1))));
    sitio.dataset.guia = "si";
    const tema = inicio?.tema ?? null;
    const lugares = rutaDe(tema);
    const lugar = Math.max(0, lugares.findIndex((l) => l.escena === inicio?.escena && l.k === (inicio?.k ?? 0)));
    publicar({ guiada: true, lugares, lugar, tema });
    reconocer();
    armar();
    medir();
    if (inicio) poner(altura(actual()));
    pos = window.scrollY;
    // Si alcanzó a moverse antes de que la guía estuviera, sigue desde donde va.
    asentar();
    mirar(performance.now(), 16);
    sitio.dataset.lista = "si";
    delete sitio.dataset.vuelve;
    sucio = true;
    pedirCuadro();
    alistar();
  };

  const apagar = () => {
    const era = actual()?.escena;
    viaje = null;
    pendiente = null;
    for (const p of puestas) {
      // Cada escena suelta su lienzo: de corrido nadie lo vuelve a dibujar y ahí van las imágenes.
      Object.assign(p.avance, { falta: 9, visible: false, k: -1 });
      oyentes.get(p.el)?.forEach((f) => f(p.avance, performance.now(), 0));
      if (p.cuerpo) p.cuerpo.style.transform = "";
      delete p.el.dataset.paso;
      p.el.removeAttribute("data-fuera");
      p.el.style.removeProperty("--n");
      p.paneles.forEach((x) => {
        delete x.el.dataset.ve;
        x.el.removeAttribute("data-cerca");
      });
    }
    puestas = [];
    delete sitio.dataset.guia;
    delete sitio.dataset.lista;
    delete sitio.dataset.tinta;
    publicar({ ...INICIAL });
    if (era && era !== "portada") document.getElementById(era)?.scrollIntoView({ behavior: "instant" });
  };

  const decidir = (deCorrido = false) => {
    const cabe = cabeGuiada();
    if (cabe && !estado.guiada) encender(deCorrido);
    else if (!cabe && (estado.guiada || sitio.dataset.guia)) apagar();
  };

  /** Cambió el tamaño de la ventana, o pasó de ancha a angosta. */
  const remedir = () => {
    if (!estado.guiada) return;
    const l = actual();
    const antes = altura(l);
    const altoAntes = alto;
    const suelta = l.escena === "noche" && window.scrollY > antes + 2;
    const lugares = rutaDe(estado.tema);
    if (lugares.length !== estado.lugares.length) {
      viaje = null;
      const suyas = lugares.filter((x) => x.escena === l.escena).length;
      const lugar = lugares.findIndex((x) => x.escena === l.escena && x.k === Math.min(l.k, suyas - 1));
      publicar({ lugares, lugar: Math.max(0, lugar) });
      reconocer();
      armar();
    }
    medir();
    if (viaje) viaje.a = altura(viaje.d);
    // Solo si cambió de tamaño: en el pie la persona se mueve por su cuenta.
    else if (!suelta && !arrastrando && !escribiendo() && (altura(actual()) !== antes || alto !== altoAntes)) poner(altura(actual()));
    pedirCuadro();
  };

  const restauraba = window.history.scrollRestoration;
  decidir();
  for (const q of [GUIADA, ANGOSTA]) {
    oir(window.matchMedia(q), "change", () => {
      decidir(true);
      remedir();
    });
  }
  window.history.scrollRestoration = "manual";
  const observador = new ResizeObserver(remedir);
  observador.observe(document.body);
  const etapa = sitio.querySelector(".etapa");
  if (etapa) observador.observe(etapa);
  limpiar.push(() => observador.disconnect());

  oir(
    window,
    "scroll",
    () => {
      sucio = true;
      pedirCuadro();
      if (!estado.guiada || viaje || arrastrando) return;
      if (Math.abs(window.scrollY - altura(actual())) >= 2) ajeno();
    },
    { passive: true },
  );
  oir(window, "scrollend", asentar);
  oir(document, "focusout", () => estado.guiada && ajeno());

  // Antes que nadie: así tampoco los enlaces de Next alcanzan a recargar la página.
  oir(
    document,
    "click",
    (ev) => {
      const e = ev as MouseEvent;
      const a = (e.target as Element).closest?.<HTMLAnchorElement>("a[href]");
      if (!a || !estado.guiada || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === "_blank") return;
      if (a.origin !== window.location.origin || a.pathname !== window.location.pathname) return;
      const foco = e.detail === 0;
      if (a.dataset.guia) {
        e.preventDefault();
        avanzar(a.dataset.guia === "1" ? 1 : -1);
        return;
      }
      const destino = a.hash ? destinoDe(a.hash.slice(1)) : { escena: "portada" };
      if (!destino) return;
      e.preventDefault();
      // El botón de volver trae de regreso a esta parada.
      if (a.hash) window.history.pushState({ ...window.history.state }, "", a.hash);
      ir({ ...destino, tema: a.dataset.tema === undefined ? undefined : a.dataset.tema || null, foco });
    },
    { capture: true },
  );
  oir(window, "popstate", (e) => {
    const r = (e as PopStateEvent).state?.recorrido as Destino | undefined;
    if (r && estado.guiada && window.location.pathname === "/") ir(r);
  });
  // Antes de que alcance a tocarlo, la escena ya viene en camino.
  oir(
    document,
    "pointerover",
    (e) => {
      const a = (e.target as Element).closest?.<HTMLAnchorElement>('a[href^="#"]');
      const d = a && estado.guiada ? destinoDe(a.hash.slice(1)) : null;
      if (d) void preparar(d.escena);
    },
    { passive: true },
  );

  // Con el teclado se puede llegar a algo de otra parada: la página va hasta allá.
  oir(document, "focusin", (e) => {
    if (!estado.guiada || viaje) return;
    const en = e.target as Element;
    const p = puestas.find((x) => x.n && x.el.contains(en));
    if (!p) return;
    const panel = p.paneles.find((x) => x.el.contains(en));
    const { escena, k } = actual();
    if (escena === p.id && (!panel || panel.en.includes(k))) return;
    conTeclado = performance.now();
    ir({ escena: p.id, k: panel?.en[0] ?? 0 });
  });

  limpiar.push(
    alPrincipio(pasoDeCuadro),
    escucharGestos({
      alGesto: (sentido) => {
        arrastrando = false;
        if (viaje || performance.now() - llegada > 110) avanzar(sentido);
      },
      alArrastrar: (px) => {
        if (viaje) return;
        arrastrando = true;
        poner(altura(actual()) + px * 0.6);
      },
      alSoltar: () => {
        if (!arrastrando) return;
        arrastrando = false;
        viajar(actual(), actual(), { dura: 280 });
      },
      alExtremo: (sentido) => ir({ escena: sentido > 0 ? "noche" : "portada" }),
      libre: (sentido) => {
        if (!estado.guiada) return true;
        if (viaje) return false;
        const { escena, k } = actual();
        if (sentido < 0 && escena === "portada" && !k) return window.scrollY < 2;
        if (escena !== "noche") return false;
        // El pie puede ser más alto que la pantalla: ahí se mueve como cualquier página.
        const arriba = altura(actual());
        return sentido > 0 ? final > arriba + 1 : window.scrollY > arriba + 60;
      },
      quieta: () => (viaje ? 0 : performance.now() - llegada),
    }),
  );

  return () => {
    limpiar.forEach((f) => f());
    window.clearTimeout(reloj);
    window.clearTimeout(alistando);
    window.history.scrollRestoration = restauraba;
    viaje = null;
    pendiente = null;
    puestas = [];
    raiz = null;
    delete sitio.dataset.guia;
    delete sitio.dataset.lista;
    delete sitio.dataset.tinta;
    publicar({ ...INICIAL });
  };
}
