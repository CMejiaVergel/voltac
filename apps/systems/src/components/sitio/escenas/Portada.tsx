"use client";

import * as React from "react";
import Link from "next/link";
import { FOTOS } from "@/content/imagenes";
import { MAIN_ACTION } from "@/content/services";
import { PORTAFOLIO } from "@/content/portafolio";
import { Retrato } from "../Retrato";
import { mezcla, parte, pedirCuadro, tramo } from "../motor/cuadro";
import { seguirEscena } from "../motor/guia";
import { abrirLienzo, archivoDe, direccion, escalaLienzo, puedeDibujar, type Lienzo } from "../motor/lienzo";
import { ANGOSTA, hayMovimiento } from "../motor/modo";
import { Escena } from "./Escena";
import { camara, proyectar, type Marco } from "./gemelo-camara";
import "./cielo.css";
import "./portada.css";

/** Lugares de la foto que el gemelo señala: posición y profundidad. */
const SENALES = [
  { u: 0.262, v: 0.075, d: 0.27, texto: "Grúa", valor: "Revisión al día" },
  { u: 0.8, v: 0.462, d: 0.3, texto: "Patio", valor: "62 % ocupado" },
  { u: 0.4, v: 0.455, d: 0.24, texto: "Contenedor", valor: "Entró hoy, 5:20\u00a0a.\u00a0m." },
];

/** Alto de la cabecera. */
const CABECERA = 70;
const SOL_MS = 3000;
const PROPORCION = FOTOS.puerto.alto / FOTOS.puerto.ancho;

/** Amanece, la foto se vuelve su gemelo digital y ahí se escoge una pregunta. */
export function Portada() {
  const escena = React.useRef<HTMLElement>(null);
  const img = React.useRef<HTMLImageElement>(null);
  const noche = React.useRef<HTMLDivElement>(null);
  const titular = React.useRef<HTMLSpanElement>(null);
  const titularFrente = React.useRef<HTMLSpanElement>(null);
  const definicion = React.useRef<HTMLDivElement>(null);
  const senales = React.useRef<(HTMLDivElement | null)[]>([]);

  React.useEffect(() => {
    const seccion = escena.current;
    const im = img.current;
    const etapa = seccion?.querySelector<HTMLElement>(".etapa__cuerpo");
    if (!seccion || !im || !etapa || !hayMovimiento()) return;

    let vivo = true;
    let lienzo: Lienzo<"gemelo"> | null = null;
    let viva = false;
    let inicioSol = 0;
    let foto: Marco = { x: 0, y: 0, ancho: 1, alto: 1 };
    let corre = [0, 0];
    let escala = 1;
    let dicho = "";
    const meta: [number, number] = [0, 0];
    const puntero: [number, number] = [0, 0];

    const acomodar = () => {
      const { clientWidth: ancho, clientHeight: alto } = etapa;
      const s = escalaLienzo(ancho, alto);
      escala = s;
      foto = { x: im.offsetLeft, y: im.offsetTop, ancho: im.offsetWidth, alto: im.offsetHeight };
      const angosta = window.matchMedia(ANGOSTA).matches;
      corre = angosta ? [-0.055, -0.01] : [0.13, -0.03];
      const d = definicion.current;
      const caja = d ? [d.offsetLeft, d.offsetTop, d.offsetWidth, d.offsetHeight] : [0, 0, 1, 1];
      lienzo?.mandar({
        texto: [(caja[0] + caja[2] / 2) * s, (caja[1] + caja[3] / 2) * s, (caja[2] / 2 + 190) * s, (caja[3] / 2 + (angosta ? 64 : 130)) * s],
        ancho: Math.round(ancho * s),
        alto: Math.round(alto * s),
      });
      dicho = "";
      pedirCuadro();
    };

    const preparar = async () => {
      try {
        if (!puedeDibujar()) throw new Error("Sin lienzo aparte");
        const archivo = await archivoDe(im);
        if (!vivo) return;
        const nuevo = abrirLienzo(
          "gemelo",
          { foto: archivo, prof: direccion(FOTOS.puerto.prof), liviano: window.innerWidth < 760 },
          { marco: foto, sol: 0, escaneo: 0, vuelo: 0, puntero: [0, 0], luz: 1, texto: [0, 0, 1, 1], verTexto: 0 },
        );
        lienzo = nuevo;
        nuevo.elemento.className = "amanecer__lienzo";
        im.parentElement?.after(nuevo.elemento);
        acomodar();
        await nuevo.listo;
        if (!vivo) return;
        // En un equipo lento la foto ya amaneció sola: el dibujo entra con el sol arriba.
        const sola = im.getAnimations().find((a) => typeof a.effect?.getComputedTiming().progress === "number");
        if (sola) {
          await sola.finished;
          if (!vivo) return;
          seccion.dataset.sola = "si";
        }
        im.style.opacity = "";
        seccion.dataset.viva = "si";
        inicioSol = performance.now() + (sola ? -SOL_MS : 120);
        viva = true;
        pedirCuadro();
      } catch {
        // Sin gráfica compatible queda la foto, que se apaga al pasar a la siguiente parada.
        lienzo?.cerrar();
        lienzo = null;
        // No hay dibujo que esperar: la foto y su velo amanecen de una vez.
        if (vivo) {
          for (const a of seccion.getAnimations({ subtree: true })) {
            const espera = a.effect?.getComputedTiming().delay ?? 0;
            if (a instanceof CSSAnimation && /^(foto-sola|velo-solo)$/.test(a.animationName) && Number(a.currentTime) < espera) a.currentTime = espera;
          }
        }
        if (vivo) seccion.dataset.viva = "no";
      }
    };

    const quitar = seguirEscena(seccion, (a, ahora, dt) => {
      if (!a.visible) return;
      const avance = parte(a.paso, 0, 1);
      const lista = parte(a.paso, 1, 2);

      const sol = viva ? parte(ahora - inicioSol, 0, SOL_MS) : 0;
      const dx = meta[0] - puntero[0];
      const dy = meta[1] - puntero[1];
      const moviendo = Math.abs(dx) + Math.abs(dy) > 0.002;
      if (moviendo) {
        const k = 1 - Math.exp(-dt / 140);
        puntero[0] += dx * k;
        puntero[1] += dy * k;
      }

      const estado = `${avance.toFixed(4)} ${lista.toFixed(4)} ${sol.toFixed(3)} ${puntero[0].toFixed(4)} ${puntero[1].toFixed(4)} ${foto.ancho}`;
      if (estado === dicho) return moviendo || (viva && sol < 1);
      dicho = estado;

      const sube = Math.round(-tramo(avance, 0, 0.34) * 0.26 * window.innerHeight);
      for (const el of [titular.current, titularFrente.current]) {
        if (!el) continue;
        el.style.transform = `translate3d(0, ${sube}px, 0)`;
        el.style.opacity = (1 - tramo(avance, 0.08, 0.27)).toFixed(3);
      }
      if (noche.current) noche.current.style.opacity = tramo(avance, 0.1, 0.46).toFixed(3);

      // La cámara se corre al volar: el texto queda a un lado y las dos personas al otro.
      const viaja = tramo(avance, 0.3, 1);
      const vuelo = viaja * 0.42 + lista * 0.5;
      const marco = { ...foto, x: foto.x + corre[0] * viaja * foto.ancho, y: foto.y + corre[1] * viaja * foto.alto };
      const verTexto = tramo(avance, 0.62, 0.86) * (1 - tramo(lista, 0, 0.4));
      if (viva) {
        lienzo?.mandar({
          sol: 1 - Math.pow(1 - sol, 2.4),
          escaneo: parte(avance, 0.08, 0.56),
          vuelo,
          puntero,
          marco: { x: marco.x * escala, y: marco.y * escala, ancho: marco.ancho * escala, alto: marco.alto * escala },
          luz: mezcla(1, 0.12, tramo(lista, 0, 0.8)),
          verTexto,
        });
      } else im.style.opacity = (mezcla(1, 0.2, tramo(avance, 0.1, 0.6)) * mezcla(1, 0.5, lista)).toFixed(3);

      const ancho = etapa.clientWidth;
      const ver = tramo(avance, 0.74, 0.9) * (1 - tramo(lista, 0, 0.3));
      const vista = camara(viva ? vuelo : 0, puntero);
      for (let i = 0; i < SENALES.length; i++) {
        const el = senales.current[i];
        if (!el) continue;
        const s = SENALES[i];
        const p = proyectar(s.u, s.v, s.d, marco, PROPORCION, vista);
        // En pantallas angostas el letrero se corre lo justo para no cortarse ni subirse al logo.
        const x = Math.min(ancho - 176, Math.max(14, p.x));
        const y = Math.max(CABECERA + 84, p.y);
        el.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
        el.style.opacity = Math.abs(x - p.x) > 60 ? "0" : ver.toFixed(3);
      }
      return moviendo || (viva && sol < 1);
    });

    const observador = new ResizeObserver(acomodar);
    for (const el of [etapa, im, definicion.current]) if (el) observador.observe(el);

    const alMover = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      meta[0] = (e.clientX / window.innerWidth) * 2 - 1;
      meta[1] = (e.clientY / window.innerHeight) * 2 - 1;
      pedirCuadro();
    };
    seccion.addEventListener("pointermove", alMover, { passive: true });
    void preparar();

    return () => {
      vivo = false;
      quitar();
      observador.disconnect();
      seccion.removeEventListener("pointermove", alMover);
      lienzo?.cerrar();
    };
  }, []);

  return (
    <Escena ref={escena} id="portada" className="amanecer" tintas="clara clara clara">
      <div className="amanecer__frente">
        <div className="amanecer__cielo" aria-hidden="true" />
        <div ref={noche} className="amanecer__noche" aria-hidden="true" />

        <h1 className="amanecer__titulo">
          <span ref={titular} className="amanecer__mas">
            Le construimos
          </span>{" "}
          <span className="solo-lector">el software que su empresa necesita.</span>
        </h1>

        <Retrato
          foto={FOTOS.puerto}
          refImg={img}
          prioridad
          sizes="(max-aspect-ratio: 11/10) 178vw, 100vw"
          className="amanecer__foto"
        />

        {/* El titular se trenza con la foto: por delante de la grúa, para que se lea, y por detrás del casco. */}
        <span ref={titularFrente} className="amanecer__mas amanecer__mas--frente" aria-hidden="true">
          Le construimos
        </span>

        <div className="amanecer__columna" data-en="0" data-desde="0" data-ve="si">
          <p className="amanecer__menos" aria-hidden="true">
            el software que su empresa necesita.
          </p>
          <p className="amanecer__bajada">
            Abre una pantalla y ahí está: quién tiene cada herramienta, qué hay en la planta y cómo va la obra.
          </p>
          <div className="acciones">
            <Link href="/cotizar" className="boton">
              {MAIN_ACTION}
            </Link>
          </div>
          <p className="amanecer__nota">En dos semanas lo tiene andando en una bodega, una obra o un área.</p>
        </div>
      </div>

      <div className="amanecer__senales" aria-hidden="true">
        {SENALES.map((s, i) => (
          <div
            key={s.texto}
            ref={(el) => {
              senales.current[i] = el;
            }}
            className="senal"
          >
            <p>
              <span>{s.texto}</span>
              <strong>{s.valor}</strong>
            </p>
          </div>
        ))}
      </div>

      <div ref={definicion} className="amanecer__definicion" data-en="1" data-desde="0.7">
        <p className="amanecer__termino">Ahí está.</p>
        <p>
          Toda la operación en una pantalla: qué hay, dónde está y quién lo tiene. A eso le llaman gemelo digital.
        </p>
        <p className="amanecer__ejemplo">Los datos son de ejemplo.</p>
      </div>

      <div className="lista" id="preguntas" data-en="2">
        <div className="lista__texto">
          <h2>¿Cuál de estas preguntas oye todos los días?</h2>
          <p>Escoja la suya y le mostramos cómo se resuelve. Si oye varias, siga bajando.</p>
        </div>
        <ol>
          {PORTAFOLIO.map(({ clave, servicio }) => (
            <li key={clave}>
              <a href={`#${clave}`} data-tema={clave}>
                <span className="lista__pregunta">{servicio.shortQuestion}</span>
                <span className="lista__que">{servicio.title}</span>
                <span className="lista__precio">{servicio.price}</span>
              </a>
            </li>
          ))}
        </ol>
        <p className="lista__nota">Precios antes de IVA.</p>
      </div>
    </Escena>
  );
}
