"use client";

import * as React from "react";
import { FOTOS } from "@/content/imagenes";
import { solucion } from "@/content/portafolio";
import { Retrato } from "../Retrato";
import { parte, tramo } from "../motor/cuadro";
import { ir, seguirEscena, useGuiada } from "../motor/guia";
import { abrirLienzo, archivoDe, escalaLienzo, puedeDibujar, type Lienzo } from "../motor/lienzo";
import { ANGOSTA, hayMovimiento } from "../motor/modo";
import { vidaDeLienzo } from "../motor/vida";
import { Escena } from "./Escena";
import { COLORES, MURO } from "./muro";
import "./modulo.css";
import "./medida.css";

const CLAVE = "medida";
const S = solucion(CLAVE);

const NOMBRES: Record<(typeof COLORES)[number], string> = {
  naranja: "Naranja",
  rojo: "Rojo",
  azul: "Azul",
  verde: "Verde",
  aguamarina: "Aguamarina",
};
const CONTEO = COLORES.map((c, i) => ({ color: c, nombre: NOMBRES[c], total: MURO.filter((t) => t[0] === i).length }));
const AZULES = CONTEO.find((c) => c.color === "azul")!.total;
const OPCIONES = [5, AZULES, 14];

/** De la foto: dónde empieza la pared y dónde termina el último piso. */
const PARED = { arriba: 0.287, abajo: 0.795 };

/** 2:30 p. m. Una pared de contenedores que se cuenta sola: el problema de un patio, resuelto en dos semanas. */
export function Medida() {
  const escena = React.useRef<HTMLElement>(null);
  const patio = React.useRef<HTMLDivElement>(null);
  const img = React.useRef<HTMLImageElement>(null);
  const cielo = React.useRef<HTMLDivElement>(null);
  const conteo = React.useRef<HTMLDListElement>(null);
  const guiada = useGuiada();
  const [dicho, setDicho] = React.useState<number | null>(null);

  React.useEffect(() => {
    const seccion = escena.current;
    const etapa = seccion?.querySelector<HTMLElement>(".etapa");
    const pregunta = seccion?.querySelector<HTMLElement>(".medida__pregunta");
    const foto = patio.current;
    const im = img.current;
    const c = conteo.current;
    if (!guiada || !seccion || !etapa || !pregunta || !foto || !im || !c || !hayMovimiento()) return;
    const angosta = window.matchMedia(ANGOSTA);
    let lienzo: Lienzo<"pared"> | null = null;
    let viaje = 0;

    /* La pared queda debajo de la pregunta y, si alcanza, entera antes de la guía. */
    const encuadrar = () => {
      const guia = parseFloat(getComputedStyle(etapa).getPropertyValue("--guia")) || 0;
      const alto = etapa.clientHeight - guia;
      const H = foto.offsetHeight;
      const libre = pregunta.offsetTop + pregunta.offsetHeight + alto * 0.02;
      const y = libre - PARED.arriba * H;
      foto.style.top = `${Math.round(angosta.matches ? y : Math.min(0, Math.max(alto - H, y)))}px`;
    };

    // Cada contenedor tiene su puesto en la barra de su color.
    const medidas = () => {
      const base = etapa.getBoundingClientRect();
      const i = im.getBoundingClientRect();
      const s = escalaLienzo(base.width, base.height);
      const barras = [...c.querySelectorAll<HTMLElement>(".barra")].map((b) => b.getBoundingClientRect());
      const filas = Number(getComputedStyle(c).getPropertyValue("--filas")) || 3;
      const puesto = COLORES.map(() => 0);
      const puestos = new Float32Array(MURO.length * 5);
      // Primero salen los de arriba a la derecha: así la pared se desarma como se desarma de verdad.
      const orden = MURO.map((t, n) => ({ n, k: t[2] * 1.4 - t[1] * 0.35 })).sort((a, b) => a.k - b.k);
      const turno = new Float32Array(MURO.length);
      orden.forEach((o, k) => (turno[o.n] = k / MURO.length));
      MURO.forEach((t, n) => {
        const b = barras[t[0]];
        const q = puesto[t[0]]++;
        const niveles = Math.min(filas, CONTEO[t[0]].total);
        const alto = b.height / niveles;
        const ancho = alto * 0.84;
        const x = b.left - base.left + Math.floor(q / filas) * ancho;
        const y = b.top - base.top + (niveles - 1 - (q % filas)) * alto;
        puestos.set([x * s, y * s, (ancho - 1) * s, (alto - 1) * s, turno[n] * 0.58], n * 5);
      });
      return {
        ancho: Math.round(base.width * s),
        alto: Math.round(base.height * s),
        marco: [(i.left - base.left) * s, (i.top - base.top) * s, i.width * s, i.height * s] as const,
        salto: base.height * 0.05 * s,
        puestos,
      };
    };

    const dibujar = async (sirve: () => boolean) => {
      const archivo = await archivoDe(im);
      if (!sirve()) return;
      const nuevo = abrirLienzo("pared", { foto: archivo });
      lienzo = nuevo;
      nuevo.elemento.classList.add("medida__lienzo");
      cielo.current?.after(nuevo.elemento);
      const cerrar = () => {
        nuevo.cerrar();
        if (lienzo === nuevo) lienzo = null;
        seccion.dataset.viva = "no";
      };
      try {
        await nuevo.listo;
      } catch (e) {
        cerrar();
        throw e;
      }
      seccion.dataset.viva = "si";
      nuevo.mandar({ ...medidas(), avance: viaje });
      return cerrar;
    };
    // Sin lienzo la escena se cuenta igual: la foto se va y la gráfica aparece.
    const vida = puedeDibujar() ? vidaDeLienzo(dibujar) : null;

    const quitar = seguirEscena(seccion, (a) => {
      vida?.seguir(a.falta);
      if (!a.visible) return;
      const antes = viaje;
      viaje = parte(a.paso, 0.04, 0.96);
      if (viaje !== antes) lienzo?.mandar({ avance: viaje });
      if (cielo.current) cielo.current.style.opacity = tramo(a.paso, 0.03, 0.34).toFixed(3);
    });
    const observador = new ResizeObserver(() => {
      encuadrar();
      if (seccion.dataset.viva === "si") lienzo?.mandar(medidas());
    });
    for (const e of [etapa, foto, pregunta, c]) observador.observe(e);
    encuadrar();
    return () => {
      quitar();
      observador.disconnect();
      vida?.terminar();
      foto.style.top = "";
    };
  }, [guiada]);

  const decir = (n: number) => {
    setDicho(n);
    ir({ escena: CLAVE, k: 1 });
  };

  return (
    <Escena ref={escena} id={CLAVE} className="medida" tintas="oscura oscura oscura">
      <div ref={patio} className="medida__patio">
        <Retrato foto={FOTOS.muro} refImg={img} sizes="(max-aspect-ratio: 11/10) 130vw, max(100vw, 150vh)" className="medida__foto" />
      </div>
      <div className="medida__alto" aria-hidden="true" />
      <div ref={cielo} className="medida__cielo" aria-hidden="true" />
      <h2 className="medida__pregunta" data-en="0" data-desde="0">
        {S.question}
      </h2>
      <div className="azules" data-en="0" data-desde="0">
        <p id="pregunta-azules">A ojo, ¿cuántos contenedores azules hay en la pared del frente?</p>
        <div role="group" aria-labelledby="pregunta-azules">
          {OPCIONES.map((n) => (
            <button key={n} type="button" aria-pressed={dicho === n} onClick={() => decir(n)}>
              {n}
            </button>
          ))}
        </div>
      </div>
      <div className="modulo modulo--medida">
        <div className="modulo__dice" data-en="1" data-cel="1 2">
          <h3>{S.answer}</h3>
        </div>
        <div className="modulo__ventana" data-en="1" data-desde={0.72}>
            <dl ref={conteo} className="conteo">
              {CONTEO.map((c) => (
                <div key={c.color}>
                  <dt>{c.nombre}</dt>
                  <dd>
                    <span className={`barra barra--${c.color}`} style={{ "--n": c.total } as React.CSSProperties} aria-hidden="true" />
                    <span className="conteo__total">{c.total}</span>
                  </dd>
                </div>
              ))}
            </dl>
            <p className="conteo__dice">
              <strong aria-live="polite">
                Los azules son {AZULES}.{dicho !== null && dicho !== AZULES && ` Usted dijo ${dicho}.`}
                {dicho === AZULES && " Usted acertó."}
              </strong>{" "}
              Contar contenedores es el problema de un patio. ¿Cuál es el suyo?
            </p>
        </div>
        <div className="modulo__como" data-en="1" data-cel="2">
          <ol className="pasos pasos--lista">
            {S.how?.map((p) => (
              <li key={p.verb}>
                <strong>{p.verb}</strong> <span>{p.text}</span>
              </li>
            ))}
          </ol>
          <div className="modulo__sigue">
            <a href="#empieza" data-tema={CLAVE} className="boton">
              Me interesa
            </a>
            {S.proof && <p>{S.proof}</p>}
          </div>
        </div>
      </div>
    </Escena>
  );
}
