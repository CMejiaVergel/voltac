"use client";

import * as React from "react";
import { seguirVista, type Cercania } from "../motor/a-la-vista";
import { mezcla, pedirCuadro } from "../motor/cuadro";
import { seguirEscena } from "../motor/guia";
import { abrirLienzo, direccion, escalaLienzo, puedeDibujar, type Lienzo } from "../motor/lienzo";
import { hayMovimiento } from "../motor/modo";
import { vidaDeLienzo } from "../motor/vida";
import { Placa } from "./Placa";
import { dondeEmpaque, encuadrar, pegarPlaca, REPOSO } from "./valvula-camara";
import "./valvula.css";

/** Lo que tarda en armarse, en milisegundos. */
const ARMAR = 1500;

/**
 * El gemelo de la válvula: se arma, se abre para mostrar lo que le cambiaron y
 * se deja girar. Al final aparece su placa, que es la que se lee en campo.
 *
 * Donde no se toca (la portada) o no se puede dibujar queda la imagen quieta.
 */
export function Valvula({ paso, hecho, tactil }: { paso: number; hecho: number; tactil: boolean }) {
  const caja = React.useRef<HTMLDivElement>(null);
  const placa = React.useRef<HTMLDivElement>(null);
  const linea = React.useRef<SVGPathElement>(null);
  const pide = React.useRef({ paso, hecho });

  React.useEffect(() => {
    pide.current = { paso, hecho };
    pedirCuadro();
  }, [paso, hecho]);

  React.useEffect(() => {
    const c = caja.current;
    const chapa = placa.current;
    const raya = linea.current;
    const seccion = c?.closest<HTMLElement>(".escena, .vistazo");
    const estado = c?.parentElement?.querySelector<HTMLElement>(".historial__estado");
    if (!tactil || !c || !chapa || !raya || !estado || !seccion) return;
    let lienzo: Lienzo<"valvula"> | null = null;
    let tam = { ancho: 0, alto: 0, nitidez: 1 };
    /* Desde el recuadro de la válvula, dónde empieza el texto que cuenta qué le hicieron. */
    let texto: { x: number; y: number } | null = null;
    /* Lo que se ve ahora. En cada cuadro se acerca a lo que toca. */
    const ve = { arma: 0, corte: 0, empaque: 0, vencida: 0, abre: 0.6, lado: 0, frente: 0, cerca: 1 };
    /* Lo que ha girado la persona, encima de lo anterior. */
    const mano = { lado: 0, frente: 0, va: 0, toma: false };
    let antes = -1;

    const medir = () => {
      tam = { ancho: c.clientWidth, alto: c.clientHeight, nitidez: escalaLienzo(c.clientWidth, c.clientHeight) };
      // Leída de corrido, nadie la vuelve a mover: queda pegada a la válvula de la imagen.
      if (!lienzo && tam.ancho) chapa.style.transform = pegarPlaca(encuadrar(REPOSO, tam.ancho, tam.alto), chapa.offsetWidth, chapa.offsetHeight);
      pedirCuadro();
    };
    const observador = new ResizeObserver(medir);
    observador.observe(c);
    medir();

    const dibujar = async () => {
      const nuevo = abrirLienzo("valvula", { url: direccion("/sitio/valvula/compuerta.bin") });
      const cerrar = () => {
        nuevo.cerrar();
        if (lienzo === nuevo) lienzo = null;
        delete c.dataset.viva;
      };
      nuevo.mandar({ ...tam, pose: encuadrar(REPOSO, tam.ancho, tam.alto), arma: 0, abre: 0.6, corte: 0, empaque: 0, vencida: 0 });
      c.prepend(nuevo.elemento);
      try {
        await nuevo.listo;
      } catch (e) {
        cerrar();
        throw e;
      }
      lienzo = nuevo;
      c.dataset.viva = "";
      pedirCuadro();
      return cerrar;
    };
    const vida = puedeDibujar() && hayMovimiento() ? vidaDeLienzo(dibujar) : null;

    // En el inicio la lleva la guía; dentro de un artículo, el desplazamiento de la página.
    const seguir = seccion.matches(".escena") ? seguirEscena : seguirVista;
    const quitar = seguir(seccion, (a: Cercania, ahora: number, dt: number) => {
      vida?.seguir(a.falta);
      if (!a.visible || !tam.ancho) return;
      const { paso: p, hecho: h } = pide.current;
      if (p !== antes) {
        // Cada paso la muestra como es; el giro de la persona no se hereda.
        if (p < 1) Object.assign(ve, { arma: 0, corte: 0, empaque: 0, lado: 0, frente: 0.04 });
        mano.va = 0;
        antes = p;
      }
      if (p < 1) return;
      const cambiando = p === 1 && h === 0;
      const lista = ve.arma > 0.86;
      const quiere = {
        corte: cambiando && lista ? 1 : 0,
        empaque: cambiando && lista ? 1 : 0,
        vencida: h === 3 ? 1 : 0,
        // En cada revisión alguien mueve el volante.
        abre: h === 1 ? 0.72 : h === 2 ? 0.52 : 0.6,
        lado: p === 2 ? 0.3 : cambiando ? 0.38 : REPOSO.lado,
        frente: p === 2 ? 0.16 : cambiando ? 0.2 : REPOSO.frente,
        cerca: p === 2 ? 1.18 : 1,
      };
      const acerca = (de: number, a2: number, ms: number) => a2 + (de - a2) * Math.exp(-dt / ms);
      ve.arma = Math.min(1, ve.arma + dt / ARMAR);
      ve.corte = acerca(ve.corte, quiere.corte, 260);
      ve.empaque = acerca(ve.empaque, quiere.empaque, 200);
      ve.vencida = acerca(ve.vencida, quiere.vencida, 220);
      ve.abre = acerca(ve.abre, quiere.abre, 420);
      ve.lado = acerca(ve.lado, quiere.lado, 420);
      ve.frente = acerca(ve.frente, quiere.frente, 420);
      ve.cerca = acerca(ve.cerca, quiere.cerca, 380);
      if (!mano.toma) {
        mano.lado += mano.va * dt;
        mano.va *= Math.exp(-dt / 420);
        if (p === 2) mano.lado = acerca(mano.lado, 0, 300);
        mano.frente = acerca(mano.frente, 0, 900);
      }
      const mece = mano.toma ? 0 : 0.05 * Math.sin(ahora / 1500);
      const pose = encuadrar(
        { lado: ve.lado + mano.lado + mece, frente: Math.min(1, Math.max(-0.15, ve.frente + mano.frente)) },
        tam.ancho,
        tam.alto,
        ve.cerca,
      );
      chapa.style.transform = pegarPlaca(pose, chapa.offsetWidth, chapa.offsetHeight);
      if (!lienzo) return;
      // La línea va del empaque al borde del recuadro y de ahí al texto, sin pisar letras.
      const seVe = cambiando && ve.corte > 0.8;
      if (seVe) {
        if (!texto) {
          const [a, b] = [c.getBoundingClientRect(), estado.getBoundingClientRect()];
          texto = { x: b.left - a.left - 5, y: b.top - a.top + parseFloat(getComputedStyle(estado).fontSize) * 0.72 };
        }
        const [ex, ey] = dondeEmpaque(pose);
        raya.setAttribute("d", `M${ex.toFixed(1)} ${ey.toFixed(1)}H${tam.ancho}V${texto.y.toFixed(1)}H${texto.x.toFixed(1)}`);
      } else texto = null;
      raya.toggleAttribute("data-se-ve", seVe);
      const late = 0.5 + 0.5 * Math.sin(ahora / 210);
      lienzo.mandar({
        ...tam,
        pose,
        arma: ve.arma,
        abre: ve.abre,
        corte: ve.corte,
        empaque: ve.empaque * mezcla(0.72, 1, late),
        vencida: ve.vencida * mezcla(0.72, 1, late),
      });
      return true;
    });

    /* Se gira con el mouse o con el dedo, de lado. Hacia arriba y hacia abajo el dedo sigue moviendo la página. */
    let x = 0;
    let y = 0;
    const toma = (e: PointerEvent) => {
      if (pide.current.paso !== 1 || !lienzo || e.button) return;
      mano.toma = true;
      mano.va = 0;
      [x, y] = [e.clientX, e.clientY];
      c.setPointerCapture(e.pointerId);
      c.dataset.girada = "";
    };
    const mueve = (e: PointerEvent) => {
      if (!mano.toma) return;
      const dx = (e.clientX - x) * 0.011;
      mano.lado += dx;
      mano.va = mezcla(mano.va, dx / 16, 0.4);
      if (e.pointerType === "mouse") mano.frente = Math.min(0.9, Math.max(-0.5, mano.frente + (e.clientY - y) * 0.007));
      [x, y] = [e.clientX, e.clientY];
    };
    const suelta = () => {
      mano.toma = false;
    };
    c.addEventListener("pointerdown", toma);
    c.addEventListener("pointermove", mueve);
    c.addEventListener("pointerup", suelta);
    c.addEventListener("pointercancel", suelta);
    return () => {
      quitar();
      observador.disconnect();
      vida?.terminar();
      c.removeEventListener("pointerdown", toma);
      c.removeEventListener("pointermove", mueve);
      c.removeEventListener("pointerup", suelta);
      c.removeEventListener("pointercancel", suelta);
    };
  }, [tactil]);

  return (
    <>
      <div ref={caja} className="gemelo" data-tactil={tactil ? "" : undefined}>
        <picture>
          <source type="image/avif" srcSet="/sitio/valvula/entera.avif" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="gemelo__fija"
            src="/sitio/valvula/entera.webp"
            width={640}
            height={520}
            alt="Una válvula de compuerta roja con volante amarillo, conectada a su tubería"
            loading="lazy"
            decoding="async"
          />
        </picture>
        <div ref={placa} className="gemelo__placa" aria-hidden={paso !== 2}>
          <Placa numero="V-204" />
          <span className="gemelo__mira" aria-hidden="true" />
        </div>
        <p className="gemelo__lee" aria-hidden={paso !== 2}>
          Leída en campo, con el celular
        </p>
        {tactil && (
          <p className="gemelo__gira" aria-hidden="true">
            Gírela
          </p>
        )}
      </div>
      <svg className="gemelo__linea" aria-hidden="true">
        <path ref={linea} pathLength={1} />
      </svg>
    </>
  );
}
