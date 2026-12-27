"use client";

import * as React from "react";
import { enPantalla, girar, type Pose } from "../../escenas/motor-camara";
import { seguirVista } from "../../motor/a-la-vista";
import { mezcla, pedirCuadro } from "../../motor/cuadro";
import { abrirLienzo, escalaLienzo, puedeDibujar, type Lienzo, type Piezas } from "../../motor/lienzo";
import type { P3 } from "../../motor/mallas";
import { hayMovimiento } from "../../motor/modo";
import { vidaDeLienzo } from "../../motor/vida";
import "./modelo.css";

type Clase = "caldera" | "parque" | "taller" | "motor";

/** Desde dónde se mira. */
export interface Toma {
  lado: number;
  frente: number;
  /** Cuánto se acerca, y a qué punto del modelo. */
  cerca?: number;
  mira?: P3;
}

interface Opciones<C extends Clase> {
  datos: Piezas[C][0];
  /** La toma que toca ahora. Al cambiar, el modelo se acomoda solo. */
  toma: Toma;
  /** Con qué giro se mide para que quepa todo. No cambia: así el tamaño no respira. */
  reposo: Toma;
  contorno: readonly P3[];
  /** En el celular, cuánto más grande: las esquinas que no dicen nada se salen por los lados. */
  crece?: number;
  /** Hasta dónde se deja girar a cada lado. Sin esto, da la vuelta entera. */
  tope?: number;
  /** Lo propio de cada modelo, en cada cuadro. */
  cuadro: (ahora: number, dt: number, mueve: boolean) => Omit<Piezas[C][1], "ancho" | "alto" | "nitidez" | "pose">;
}

/** Lo que el lienzo se sale de la caja: al acercarse, el modelo se desvanece en vez de cortarse. */
const AIRE = { x: 56, y: 26 };

const punto = (el: HTMLElement) => el.dataset.en!.split(",").map(Number) as P3;

/**
 * Un modelo en 3D dentro de un artículo: se abre al acercarse, se suelta al alejarse y se gira
 * con el dedo o con el mouse.
 *
 * Lo que tenga `data-en="x,y,z"` adentro de la caja queda pegado a ese punto del modelo. Si el
 * equipo no puede dibujar, la pieza falla a propósito: el marco muestra el texto.
 */
export function useModelo<C extends Clase>(clase: C, opciones: Opciones<C>) {
  const caja = React.useRef<HTMLDivElement>(null);
  const pide = React.useRef(opciones);
  const marcas = React.useRef<{ el: HTMLElement; en: P3 }[]>([]);
  const [fallo, setFallo] = React.useState(false);

  React.useEffect(() => {
    pide.current = opciones;
    marcas.current = [...caja.current!.querySelectorAll<HTMLElement>("[data-en]")].map((el) => ({ el, en: punto(el) }));
    pedirCuadro();
  });

  React.useEffect(() => {
    const c = caja.current!;
    if (!puedeDibujar()) {
      setFallo(true);
      return;
    }
    const mueve = hayMovimiento();
    let lienzo: Lienzo<C> | null = null;
    let tam = { ancho: 0, alto: 0, nitidez: 1 };
    let base = { escala: 1, x: 0, y: 0 };
    let antes: Toma | null = null;
    const ve = { lado: pide.current.toma.lado, frente: pide.current.toma.frente, cerca: 1, mira: [0, 0, 0] as P3 };
    const mano = { lado: 0, frente: 0, va: 0, toma: false, vuelve: false };

    const medir = () => {
      const [ancho, alto] = [c.clientWidth, c.clientHeight];
      const [entero, largo] = [ancho + AIRE.x * 2, alto + AIRE.y * 2];
      tam = { ancho: entero, alto: largo, nitidez: escalaLienzo(entero, largo, 1_700_000) };
      const { reposo, contorno, crece = 1 } = pide.current;
      const quieta: Pose = { lado: reposo.lado, frente: reposo.frente, rueda: 0, escala: 1, x: 0, y: 0, eje: 0 };
      const q = contorno.map((p) => enPantalla(quieta, p));
      const [x0, x1] = [Math.min(...q.map((p) => p[0])), Math.max(...q.map((p) => p[0]))];
      const [y0, y1] = [Math.min(...q.map((p) => p[1])), Math.max(...q.map((p) => p[1]))];
      const escala = Math.min((ancho * (ancho < 600 ? crece : 1)) / (x1 - x0), alto / (y1 - y0));
      base = { escala, x: entero / 2 - (escala * (x0 + x1)) / 2, y: largo / 2 - (escala * (y0 + y1)) / 2 };
      pedirCuadro();
    };
    const observador = new ResizeObserver(medir);
    observador.observe(c);
    medir();

    const abrir = async () => {
      const nuevo = abrirLienzo(clase, pide.current.datos, {}, [], () => new Worker(new URL("../../motor/taller-articulos.ts", import.meta.url), { type: "module" }));
      const cerrar = () => {
        nuevo.cerrar();
        if (lienzo === nuevo) lienzo = null;
        delete c.dataset.viva;
      };
      c.prepend(nuevo.elemento);
      try {
        await nuevo.listo;
      } catch (e) {
        cerrar();
        setFallo(true);
        throw e;
      }
      lienzo = nuevo;
      c.dataset.viva = "";
      pedirCuadro();
      return cerrar;
    };
    const vida = vidaDeLienzo(abrir);

    const quitar = seguirVista(c, (a, ahora, dt) => {
      vida.seguir(a.falta);
      if (!a.visible || !tam.ancho) return;
      const { toma, tope, cuadro } = pide.current;
      if (toma !== antes) {
        mano.vuelve = antes !== null;
        mano.va = 0;
        antes = toma;
      }
      const acerca = (de: number, a2: number, ms: number) => (mueve ? a2 + (de - a2) * Math.exp(-dt / ms) : a2);
      ve.lado = acerca(ve.lado, toma.lado, 340);
      ve.frente = acerca(ve.frente, toma.frente, 340);
      ve.cerca = acerca(ve.cerca, toma.cerca ?? 1, 380);
      const mira = toma.mira;
      if (mira) ve.mira = ve.mira.map((v, k) => acerca(v, mira[k], 300)) as P3;
      if (!mano.toma) {
        mano.lado += mano.va * dt;
        mano.va *= Math.exp(-dt / 420);
        if (mano.vuelve) mano.lado = acerca(mano.lado % (Math.PI * 2), 0, 260);
        mano.frente = acerca(mano.frente, 0, mano.vuelve ? 260 : 1400);
      }
      if (tope) mano.lado = Math.min(tope, Math.max(-tope, mano.lado));
      const mece = mueve && !mano.toma ? 0.035 * Math.sin(ahora / 1700) : 0;
      const pose: Pose = {
        lado: ve.lado + mano.lado + mece,
        frente: Math.min(1.2, Math.max(-0.1, ve.frente + mano.frente)),
        rueda: 0,
        eje: 0,
        x: base.x,
        y: base.y,
        escala: base.escala * ve.cerca,
      };
      if (Math.abs(ve.cerca - 1) > 0.001) {
        // Al acercarse, lo que se mira se corre hacia el centro sin sacar el resto del todo.
        const [mx, my] = enPantalla(pose, ve.mira);
        const t = Math.min(1, Math.abs(ve.cerca - 1) * 1.7);
        pose.x += (tam.ancho / 2 - mx) * t;
        pose.y += (tam.alto / 2 - my) * t;
      }
      c.toggleAttribute("data-cerca", ve.cerca > 1.05);
      const g = girar(pose);
      for (const { el, en } of marcas.current) {
        const [x, y] = enPantalla(pose, en);
        el.style.transform = `translate3d(${(x - AIRE.x).toFixed(1)}px, ${(y - AIRE.y).toFixed(1)}px, 0)`;
        el.toggleAttribute("data-fuera", x < AIRE.x || y < AIRE.y || x > tam.ancho - AIRE.x || y > tam.alto - AIRE.y);
        el.toggleAttribute("data-detras", g[2] * en[0] + g[5] * en[1] + g[8] * en[2] < -0.6);
      }
      lienzo?.mandar({ ...tam, pose, ...cuadro(ahora, dt, mueve) } as Partial<Piezas[C][1]>);
      return mueve || mano.toma || Math.abs(mano.va) > 1e-5;
    });

    /* Se gira de lado. Con el dedo, hacia arriba y hacia abajo la página sigue bajando. */
    let desde: { x: number; y: number; id: number } | null = null;
    const baja = (e: PointerEvent) => {
      if (!e.button && lienzo) desde = { x: e.clientX, y: e.clientY, id: e.pointerId };
    };
    const corre = (e: PointerEvent) => {
      if (!desde || e.pointerId !== desde.id) return;
      const dx = e.clientX - desde.x;
      if (!mano.toma) {
        if (Math.abs(dx) < 6) return;
        // Un toque sobre un botón sigue siendo un toque; de aquí en adelante, es un giro.
        c.setPointerCapture(e.pointerId);
        mano.toma = true;
        mano.vuelve = false;
        c.dataset.girada = "";
      }
      const giro = dx * (tam.ancho < 700 ? 0.0095 : 0.0075);
      mano.lado += giro;
      mano.va = mezcla(mano.va, giro / 16, 0.4);
      if (e.pointerType === "mouse") mano.frente = Math.min(0.8, Math.max(-0.5, mano.frente + (e.clientY - desde.y) * 0.005));
      desde = { ...desde, x: e.clientX, y: e.clientY };
      pedirCuadro();
    };
    const suelta = () => {
      desde = null;
      mano.toma = false;
      pedirCuadro();
    };
    const oye: [string, (e: PointerEvent) => void][] = [["pointerdown", baja], ["pointermove", corre], ["pointerup", suelta], ["pointercancel", suelta]];
    for (const [cual, f] of oye) c.addEventListener(cual, f as EventListener);
    return () => {
      quitar();
      observador.disconnect();
      vida.terminar();
      for (const [cual, f] of oye) c.removeEventListener(cual, f as EventListener);
    };
  }, [clase]);

  if (fallo) throw new Error("Este equipo no puede dibujar el modelo");
  return caja;
}

/** La caja donde se dibuja, con lo que va encima. */
export function Escenario({ caja, children, dice = "Gírela" }: { caja: React.RefObject<HTMLDivElement | null>; children?: React.ReactNode; dice?: string }) {
  return (
    <div ref={caja} className="modelo">
      {children}
      <p className="modelo__gira" aria-hidden="true">
        {dice}
      </p>
    </div>
  );
}
