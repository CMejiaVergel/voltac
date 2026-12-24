"use client";

import * as React from "react";
import Link from "next/link";
import { FOTOS } from "@/content/imagenes";
import { SERVICES } from "@/content/services";
import { Retrato } from "../Retrato";
import { Rotulo } from "../Rotulo";
import { parte, tramo } from "../motor/cuadro";
import { abrirLienzo, archivoDe, escalaLienzo, puedeDibujar, type Lienzo } from "../motor/lienzo";
import { hayMovimiento, seguirRecorrido } from "../motor/recorrido";
import { COLORES, MURO } from "./muro";
import "./informacion.css";

const SERVICIO = SERVICES.find((s) => s.slug === "informacion-ordenada-para-decidir")!;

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

export function Informacion() {
  const pista = React.useRef<HTMLDivElement>(null);
  const fijo = React.useRef<HTMLDivElement>(null);
  const img = React.useRef<HTMLImageElement>(null);
  const cielo = React.useRef<HTMLDivElement>(null);
  const conteo = React.useRef<HTMLDListElement>(null);
  const pregunta = React.useRef<HTMLDivElement>(null);
  const respuesta = React.useRef<HTMLParagraphElement>(null);
  const [dicho, setDicho] = React.useState<number | null>(null);

  React.useEffect(() => {
    const f = fijo.current;
    const im = img.current;
    const c = conteo.current;
    if (!pista.current || !f || !im || !c || !hayMovimiento() || !puedeDibujar()) return;
    let lienzo: Lienzo<"pared"> | null = null;
    let abriendo = false;
    let fallo = false;
    let cerca = false;
    let avance = 0;
    const viaje = () => parte(avance, 0.2, 0.74);

    // Cada contenedor tiene su puesto en la barra de su color.
    const medidas = () => {
      const base = f.getBoundingClientRect();
      const i = im.getBoundingClientRect();
      const s = escalaLienzo(base.width, base.height);
      const barras = [...c.querySelectorAll<HTMLElement>(".barra")].map((b) => b.getBoundingClientRect());
      const filas = Number(getComputedStyle(c).getPropertyValue("--filas")) || 2;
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

    const soltar = () => {
      lienzo?.cerrar();
      lienzo = null;
      f.dataset.viva = "no";
    };

    const abrir = async () => {
      abriendo = true;
      try {
        const foto = await archivoDe(im);
        if (!cerca) return;
        const nuevo = abrirLienzo("pared", { foto });
        lienzo = nuevo;
        nuevo.elemento.classList.add("informacion__lienzo");
        im.closest("picture")?.after(nuevo.elemento);
        await nuevo.listo;
        if (lienzo !== nuevo) return;
        // Primero se coloca la gráfica: sin eso las barras no tienen medida.
        f.dataset.viva = "si";
        nuevo.mandar({ ...medidas(), avance: viaje() });
      } catch (e) {
        fallo = true;
        soltar();
        if (process.env.NODE_ENV !== "production") console.warn("Pared sin animar:", e);
      } finally {
        abriendo = false;
      }
    };

    const quitar = seguirRecorrido(pista.current, (r) => {
      cerca = r.cerca;
      if (cerca && !lienzo && !abriendo && !fallo) void abrir();
      else if (!cerca && lienzo) soltar();
      if (!r.visible) return;
      const antes = viaje();
      avance = r.avance;
      if (viaje() !== antes) lienzo?.mandar({ avance: viaje() });
      if (cielo.current) cielo.current.style.opacity = tramo(avance, 0.2, 0.42).toFixed(3);
      const ver = tramo(avance, 0.68, 0.8);
      c.style.setProperty("--ver", ver.toFixed(3));
      if (pregunta.current) {
        const fuera = tramo(avance, 0.2, 0.3);
        pregunta.current.style.opacity = (1 - fuera).toFixed(3);
        pregunta.current.style.visibility = fuera >= 1 ? "hidden" : "visible";
      }
      if (respuesta.current) {
        const llega = tramo(avance, 0.76, 0.88);
        respuesta.current.style.opacity = llega.toFixed(3);
        respuesta.current.style.transform = `translate3d(0, ${Math.round((1 - llega) * 20)}px, 0)`;
      }
    });
    const observador = new ResizeObserver(() => {
      if (f.dataset.viva === "si") lienzo?.mandar(medidas());
    });
    observador.observe(f);
    return () => {
      cerca = false;
      quitar();
      observador.disconnect();
      soltar();
    };
  }, []);

  return (
    <section className="informacion" id="informacion" data-momento="informacion">
      <div ref={pista} className="informacion__pista">
        <div ref={fijo} className="informacion__fijo">
          <Retrato foto={FOTOS.muro} refImg={img} sizes="max(100vw, 150vh)" className="informacion__foto" />
          <div ref={cielo} className="informacion__cielo" aria-hidden="true" />
          <Rotulo id="informacion">{SERVICIO.title}</Rotulo>

          <div ref={pregunta} className="pregunta">
            <p id="pregunta-azules">A ojo, ¿cuántos contenedores azules hay en la pared del frente?</p>
            <div role="group" aria-labelledby="pregunta-azules">
              {OPCIONES.map((n) => (
                <button key={n} type="button" aria-pressed={dicho === n} onClick={() => setDicho(n)}>
                  {n}
                </button>
              ))}
            </div>
          </div>

          <div className="grafica">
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
            <p ref={respuesta} className="grafica__respuesta">
              <strong>
                Los azules son {AZULES}.{dicho !== null && dicho !== AZULES && ` Usted dijo ${dicho}.`}
                {dicho === AZULES && " Usted acertó."}
              </strong>
              <span>{SERVICIO.quote}</span>
            </p>
          </div>
        </div>
      </div>
      <div className="informacion__practica">
        <h3>Así se ve en la práctica</h3>
        <ul>
          {SERVICIO.practice.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
        <Link href={`/servicios#${SERVICIO.slug}`} className="enlace">
          Ver en detalle
        </Link>
      </div>
    </section>
  );
}
