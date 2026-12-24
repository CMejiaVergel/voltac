"use client";

import * as React from "react";
import Link from "next/link";
import { FOTOS } from "@/content/imagenes";
import { GLOSSARY, SERVICES } from "@/content/services";
import { JORNADA, horaTexto } from "@/content/jornada";
import { Retrato } from "../Retrato";
import { alCuadro, mezcla, parte, tramo } from "../motor/cuadro";
import { abrirLienzo, archivoDe, direccion, escalaLienzo, puedeDibujar, type Lienzo } from "../motor/lienzo";
import { hayMovimiento, seguirRecorrido } from "../motor/recorrido";
import { camara, proyectar, type Marco } from "./gemelo-camara";
import "./cielo.css";
import "./amanecer.css";

const DEFINICION = GLOSSARY.find((g) => g.term === "Gemelo digital");

/** El servicio que no tiene hora: atiende siempre. */
const SIEMPRE = SERVICES.find((s) => s.slug === "atencion-automatica-clientes");

/** Lugares de la foto que el gemelo señala: posición y profundidad. */
const SENALES = [
  { u: 0.262, v: 0.075, d: 0.27, texto: "Grúa", valor: "En operación" },
  { u: 0.93, v: 0.475, d: 0.3, texto: "Patio", valor: "62 % ocupado" },
  { u: 0.4, v: 0.455, d: 0.24, texto: "Contenedor", valor: "Por ubicar" },
];

const SOL_MS = 3000;
const PROPORCION = FOTOS.puerto.alto / FOTOS.puerto.ancho;

export function Amanecer() {
  const escena = React.useRef<HTMLElement>(null);
  const pista = React.useRef<HTMLDivElement>(null);
  const fijo = React.useRef<HTMLDivElement>(null);
  const img = React.useRef<HTMLImageElement>(null);
  const noche = React.useRef<HTMLDivElement>(null);
  const mas = React.useRef<HTMLSpanElement>(null);
  const masFrente = React.useRef<HTMLSpanElement>(null);
  const columna = React.useRef<HTMLDivElement>(null);
  const definicion = React.useRef<HTMLDivElement>(null);
  const senales = React.useRef<(HTMLDivElement | null)[]>([]);
  const jornada = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const seccion = escena.current;
    const im = img.current;
    if (!seccion || !im || !pista.current || !jornada.current || !fijo.current) return;
    if (!hayMovimiento()) return;

    let vivo = true;
    let lienzo: Lienzo<"gemelo"> | null = null;
    let inicioSol = 0;
    let sucio = true;
    let avance = 0;
    let tapado = 0;
    let entrada = 0;
    let verTexto = 0;
    let marco: Marco = { x: 0, y: 0, ancho: 1, alto: 1 };
    const meta: [number, number] = [0, 0];
    const puntero: [number, number] = [0, 0];

    const acomodar = () => {
      if (!lienzo || !fijo.current) return;
      const { clientWidth: ancho, clientHeight: alto } = fijo.current;
      const s = escalaLienzo(ancho, alto);
      marco = { x: im.offsetLeft, y: im.offsetTop, ancho: im.offsetWidth, alto: im.offsetHeight };
      const d = definicion.current;
      const caja = d ? [d.offsetLeft, d.offsetTop, d.offsetWidth, d.offsetHeight] : [0, 0, 1, 1];
      lienzo.mandar({
        texto: [(caja[0] + caja[2] / 2) * s, (caja[1] + caja[3] / 2) * s, (caja[2] / 2 + 190) * s, (caja[3] / 2 + 130) * s],
        ancho: Math.round(ancho * s),
        alto: Math.round(alto * s),
        marco: { x: marco.x * s, y: marco.y * s, ancho: marco.ancho * s, alto: marco.alto * s },
      });
      sucio = true;
    };

    const preparar = async () => {
      try {
        if (!puedeDibujar()) throw new Error("Sin lienzo aparte");
        const foto = await archivoDe(im);
        if (!vivo) return;
        const nuevo = abrirLienzo(
          "gemelo",
          { foto, prof: direccion(FOTOS.puerto.prof), liviano: window.innerWidth < 760 },
          { sol: 0, escaneo: 0, vuelo: 0, puntero: [0, 0], luz: 1, texto: [0, 0, 1, 1], verTexto: 0 },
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
        seccion.dataset.viva = "si";
        // Los letreros recién ahora ocupan lugar: se vuelve a medir.
        acomodar();
        inicioSol = performance.now() + (sola ? -SOL_MS : 120);
        quitarDibujo = alCuadro(dibujar);
      } catch {
        lienzo?.cerrar();
        lienzo = null;
        if (vivo) quedarQuieta();
      }
    };

    // Sin gráfica compatible queda la foto fija, y los servicios van justo debajo.
    const quedarQuieta = () => {
      quitarPista();
      for (const el of [mas.current, masFrente.current, columna.current, noche.current]) el?.removeAttribute("style");
      const antes = seccion.offsetHeight;
      seccion.dataset.viva = "no";
      const sobra = antes - seccion.offsetHeight;
      // Safari no conserva la lectura cuando algo se encoge más arriba.
      if (!CSS.supports("overflow-anchor", "none") && window.scrollY > sobra) window.scrollBy(0, -sobra);
    };

    let quitarDibujo = () => {};
    const dibujar = (ahora: number, dt: number) => {
      if (!lienzo) return false;
      const sol = parte(ahora - inicioSol, 0, SOL_MS);
      const suaveSol = 1 - Math.pow(1 - sol, 2.4);
      const k = 1 - Math.exp(-dt / 140);
      const dx = meta[0] - puntero[0];
      const dy = meta[1] - puntero[1];
      const moviendo = Math.abs(dx) + Math.abs(dy) > 0.002;
      if (moviendo) {
        puntero[0] += dx * k;
        puntero[1] += dy * k;
      }
      if (!sucio && !moviendo && sol >= 1) return false;
      sucio = false;
      const escaneo = parte(avance, 0.08, 0.56);
      const vuelo = tramo(avance, 0.3, 1);
      lienzo.mandar({ sol: suaveSol, escaneo, vuelo, puntero, luz: mezcla(1, 0.12, tapado), verTexto });

      const ventana = window.innerWidth;
      const ver = tramo(avance, 0.6, 0.72) * (1 - tramo(entrada, 0.02, 0.2));
      const vista = camara(vuelo, puntero);
      for (let i = 0; i < SENALES.length; i++) {
        const el = senales.current[i];
        if (!el) continue;
        const s = SENALES[i];
        const p = proyectar(s.u, s.v, s.d, marco, PROPORCION, vista);
        // En pantallas angostas el letrero se corre lo justo para no cortarse.
        const x = Math.min(ventana - 150, Math.max(14, p.x));
        el.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(p.y)}px, 0)`;
        el.style.opacity = Math.abs(x - p.x) > 60 ? "0" : ver.toFixed(3);
      }
      return sol < 1 || moviendo;
    };

    const quitarPista = seguirRecorrido(pista.current, (r) => {
      avance = r.avance;
      sucio = true;
      const sube = Math.round(-tramo(avance, 0, 0.3) * 0.26 * window.innerHeight);
      for (const el of [mas.current, masFrente.current]) {
        if (!el) continue;
        el.style.transform = `translate3d(0, ${sube}px, 0)`;
        el.style.opacity = (1 - tramo(avance, 0.12, 0.27)).toFixed(3);
      }
      if (columna.current) {
        const fuera = tramo(avance, 0.02, 0.16);
        columna.current.style.opacity = (1 - fuera).toFixed(3);
        columna.current.style.transform = `translate3d(0, ${Math.round(-fuera * 28)}px, 0)`;
        columna.current.style.visibility = fuera >= 1 ? "hidden" : "visible";
      }
      if (noche.current) noche.current.style.opacity = tramo(avance, 0.1, 0.46).toFixed(3);
    });

    const quitarJornada = seguirRecorrido(
      jornada.current,
      (r) => {
        entrada = r.entrada;
        tapado = parte(entrada, 0.05, 0.75);
        sucio = true;
        verTexto = tramo(avance, 0.58, 0.72) * (1 - tramo(entrada, 0.02, 0.14));
        if (definicion.current) {
          definicion.current.style.opacity = verTexto.toFixed(3);
          definicion.current.style.transform = `translate3d(0, ${Math.round((1 - tramo(avance, 0.58, 0.72)) * 18)}px, 0)`;
        }
      },
      { fija: false },
    );

    const observador = new ResizeObserver(acomodar);
    observador.observe(fijo.current);
    observador.observe(im);

    const alMover = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      meta[0] = (e.clientX / window.innerWidth) * 2 - 1;
      meta[1] = (e.clientY / window.innerHeight) * 2 - 1;
      sucio = true;
    };
    seccion.addEventListener("pointermove", alMover, { passive: true });
    void preparar();

    return () => {
      vivo = false;
      quitarDibujo();
      quitarPista();
      quitarJornada();
      observador.disconnect();
      seccion.removeEventListener("pointermove", alMover);
      lienzo?.cerrar();
    };
  }, []);

  return (
    <section ref={escena} className="amanecer" data-momento="amanecer">
      <div ref={fijo} className="amanecer__fijo">
        <div className="amanecer__cielo" aria-hidden="true" />
        <div ref={noche} className="amanecer__noche" aria-hidden="true" />

        <h1 className="amanecer__titulo">
          <span ref={mas} className="amanecer__mas">
            Más resultados.
          </span>{" "}
          <span className="amanecer__menos-lector">Menos trabajo manual.</span>
        </h1>

        <Retrato
          foto={FOTOS.puerto}
          refImg={img}
          prioridad
          sizes="(max-aspect-ratio: 11/10) 178vw, 100vw"
          className="amanecer__foto"
        />

        {/* El titular se trenza con la foto: por delante de la grúa, para que se lea, y por detrás del casco. */}
        <span ref={masFrente} className="amanecer__mas amanecer__mas--frente" aria-hidden="true">
          Más resultados.
        </span>

        <div ref={columna} className="amanecer__columna">
          <p className="amanecer__menos" aria-hidden="true">
            Menos trabajo manual.
          </p>
          <p className="amanecer__bajada">
            Identificamos las tareas que le están costando horas a su organización y las convertimos
            en procesos que se hacen solos. Para empresas y profesionales de cualquier sector.
          </p>
          <div className="acciones">
            <Link href="/cotizar" className="boton">
              Agendar conversación
            </Link>
            <Link href="/servicios" className="enlace">
              Ver los servicios
            </Link>
          </div>
          <p className="amanecer__nota">
            <span>Resultados en semanas, no en años.</span>{" "}
            <span>Entregas que puede probar cada dos semanas.</span>
          </p>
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

        {DEFINICION && (
          <div ref={definicion} className="amanecer__definicion">
            <p className="amanecer__termino">{DEFINICION.term}</p>
            <p>{DEFINICION.definition}</p>
            <p className="amanecer__ejemplo">Los datos son de ejemplo.</p>
          </div>
        )}
      </div>
      <div ref={pista} className="amanecer__pista" aria-hidden="true" />

      <div ref={jornada} className="jornada" id="servicios">
        <div className="jornada__texto">
          <h2>Servicios con un mismo objetivo.</h2>
          <p>
            Cada servicio resuelve un problema concreto. Se contratan por separado o combinados,
            según lo que hoy más le esté costando. Si no sabe por dónde empezar, se empieza por el
            primero.
          </p>
          <Link href="/servicios" className="enlace">
            Ver el portafolio
          </Link>
          <div className="jornada__ayuda">
            <h3>¿No sabe por dónde empezar?</h3>
            <p>
              Empecemos por una conversación de 30 minutos. Le decimos con franqueza si hay algo que
              valga la pena resolver.
            </p>
            <Link href="/cotizar" className="boton">
              Hablemos
            </Link>
          </div>
        </div>
        <ol className="jornada__lista">
          {JORNADA.filter((m) => m.slug).map((m) => {
            const s = SERVICES.find((x) => x.slug === m.slug);
            if (!s) return null;
            return (
              <li key={m.id}>
                <a href={`#${m.id}`}>
                  <time dateTime={`${String(Math.floor(m.minutos / 60)).padStart(2, "0")}:${String(m.minutos % 60).padStart(2, "0")}`}>
                    {horaTexto(m.minutos)}
                  </time>
                  <span>{s.title}</span>
                </a>
              </li>
            );
          })}
          {SIEMPRE && (
            <li>
              <Link href={`/servicios#${SIEMPRE.slug}`}>
                <time>A toda hora</time>
                <span>{SIEMPRE.title}</span>
              </Link>
            </li>
          )}
        </ol>
      </div>
    </section>
  );
}
