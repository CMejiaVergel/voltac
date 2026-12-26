"use client";

import * as React from "react";
import { FOTOS } from "@/content/imagenes";
import { solucion } from "@/content/portafolio";
import { Retrato } from "../Retrato";
import { mezcla, parte, pedirCuadro, tramo } from "../motor/cuadro";
import { seguirEscena, useGuiada } from "../motor/guia";
import { abrirLienzo, escalaLienzo, puedeDibujar, type Lienzo } from "../motor/lienzo";
import { ANGOSTA, hayMovimiento } from "../motor/modo";
import { vidaDeLienzo } from "../motor/vida";
import { MAXIMO, VistaMantenimiento } from "../vistazos/VistaMantenimiento";
import { Escena } from "./Escena";
import { Modulo } from "./Modulo";
import { encajar, enPantalla, mezclarPoses, PIEZAS, type Pieza, type Pose } from "./motor-camara";
import "./mantenimiento.css";

const CLAVE = "mantenimiento";
const S = solucion(CLAVE);

/** Lo que le toca a cada pieza. `en` es el punto del modelo del que sale el letrero, ya abierto. */
const NOTAS: { pieza: Pieza; nombre: string; que: string; cada: string; mal?: string; en: [number, number, number] }[] = [
  { pieza: "rodamientoEje", nombre: "Rodamiento", que: "Medir vibración", cada: "cada 30 días", mal: "5,2 mm/s. El máximo es 4,5.", en: [-1.27, -0.43, 0] },
  { pieza: "estator", nombre: "Bobinado", que: "Medir aislamiento", cada: "cada 180 días", en: [-1.02, -0.72, 0] },
  { pieza: "carcasa", nombre: "Caja de bornes", que: "Ajustar tornillos", cada: "cada 90 días", en: [0.28, 0.06, 1.42] },
  { pieza: "ventilador", nombre: "Ventilador", que: "Limpiar aspas", cada: "cada 90 días", en: [1.76, -0.8, 0] },
];

/** Dónde está el motor en la foto, en fracciones de ella, y cómo está puesto. */
const EN_FOTO = { x: 0.37, y: 0.292, escala: 0.148, lado: 0.66, frente: 0.4, rueda: 0.3 };

/** Cómo va puesto, armado y abierto. Las dos imágenes de respaldo salen con lo mismo (`Guides/Imagenes_del_sitio.md`). */
const ARMADO = { lado: 0.56, frente: 0.26, rueda: 0 };
const DESPIECE = { lado: 0.52, frente: 0.3, rueda: 0.035, ancho: 1500, alto: 640 };
/** En el celular va parado: con este giro el eje queda casi a plomo. */
const PARADO = -1.7;

/** 8:30 a. m. El motor de la foto se abre pieza por pieza, se cierra y queda andando dentro de la pantalla. */
export function Mantenimiento() {
  const escena = React.useRef<HTMLElement>(null);
  const foto = React.useRef<HTMLDivElement>(null);
  const fondo = React.useRef<HTMLDivElement>(null);
  const notas = React.useRef<HTMLUListElement>(null);
  const abierto = React.useRef<HTMLDivElement>(null);
  const vibra = React.useRef(5.2);
  // De corrido no hay lienzo ni medidas a mano: todo lo acomoda la hoja de estilos.
  const guiada = useGuiada();

  React.useEffect(() => {
    const seccion = escena.current;
    const etapa = seccion?.querySelector<HTMLElement>(".etapa");
    const puesto = seccion?.querySelector<HTMLElement>(".motor-q img");
    const f = foto.current;
    const lista = notas.current;
    const imagen = abierto.current;
    if (!guiada || !seccion || !etapa || !puesto || !f || !lista || !fondo.current || !imagen) return;
    const tela = fondo.current;
    const angosta = window.matchMedia(ANGOSTA);
    let lienzo: Lienzo<"motor"> | null = null;
    let poses: Pose[] = [];
    let caja = { ancho: 0, alto: 0, nitidez: 1 };
    let giro = 0;
    let tiembla = 0;

    const medir = () => {
      const w = etapa.clientWidth;
      const h = etapa.clientHeight;
      if (!w) return;
      const estilo = getComputedStyle(etapa);
      const cab = parseFloat(estilo.getPropertyValue("--cab")) || 72;
      const piso = h - (parseFloat(estilo.getPropertyValue("--guia")) || 0);
      const margen = parseFloat(getComputedStyle(lista).paddingLeft) || 24;
      const titulo = seccion.querySelector<HTMLElement>(".taller__titulo")!;
      const debajo = titulo.offsetTop + titulo.offsetHeight;
      const W = f.offsetWidth;
      const enFoto: Pose = {
        lado: EN_FOTO.lado,
        frente: EN_FOTO.frente,
        rueda: EN_FOTO.rueda,
        escala: W * EN_FOTO.escala,
        x: f.offsetLeft + W * EN_FOTO.x,
        y: f.offsetTop + f.offsetHeight * EN_FOTO.y,
        eje: 0,
      };
      const altoNota = Math.max(...[...lista.children].map((li) => (li as HTMLElement).offsetHeight));
      const desarmado = angosta.matches
        ? // Parado: el eje arriba y el ventilador abajo, con los letreros al lado.
          encajar({ ...DESPIECE, rueda: PARADO }, 1, { x: margen * 0.4, y: debajo + 16, ancho: w * 0.42, alto: piso - debajo - 28 })
        : // Acostado: sube hacia la derecha, donde no hay título. Abajo, una fila de letreros.
          encajar(DESPIECE, 1, { x: margen * 0.45, y: cab * 0.9, ancho: w - margen * 0.9, alto: piso - altoNota * 0.72 - cab * 0.9 });
      // Sobre la imagen que ya trae la pantalla, que está quieta: aquí no hay que esperar a que entre.
      let px = 0;
      let py = 0;
      for (let e: HTMLElement | null = puesto; e && e !== etapa; e = e.offsetParent as HTMLElement | null) {
        px += e.offsetLeft;
        py += e.offsetTop;
      }
      const pw = puesto.offsetWidth;
      const ph = puesto.offsetHeight;
      const armado = encajar(ARMADO, 0, { x: px, y: py, ancho: pw, alto: ph });
      poses = [enFoto, desarmado, armado];
      caja = { ancho: w, alto: h, nitidez: escalaLienzo(w, h) };

      /* Cada letrero va en su sitio, con una línea que llega hasta su pieza */
      const letreros = [...lista.children] as HTMLElement[];
      // Parado, los letreros van a la derecha: la línea sale del lado que les queda cerca.
      const puntos = NOTAS.map((n) => enPantalla(desarmado, [n.en[0] + PIEZAS[n.pieza].corre, angosta.matches ? Math.abs(n.en[1]) : n.en[1], n.en[2]]));
      if (angosta.matches) {
        const columna = enPantalla(desarmado, [0, 0, 0])[0] + desarmado.escala * 1.85;
        const ancho = (w - columna - margen * 0.6).toFixed(1);
        letreros.forEach((li) => (li.style.width = `${ancho}px`));
        const altos = letreros.map((li) => li.offsetHeight);
        // Cada uno a la altura de su pieza, debajo del anterior. Si el último no cabe, suben todos.
        const arriba: number[] = [];
        altos.forEach((_, i) => arriba.push(Math.max(puntos[i][1], i ? arriba[i - 1] + altos[i - 1] + 10 : debajo + 20)));
        let tope = piso;
        for (let i = altos.length - 1; i >= 0; i--) {
          arriba[i] = Math.min(arriba[i], tope - altos[i]);
          tope = arriba[i] - 4;
        }
        letreros.forEach((li, i) => {
          li.style.cssText = `--i:${i};left:${columna.toFixed(1)}px;top:${arriba[i].toFixed(1)}px;width:${ancho}px;--largo:${Math.max(12, columna - puntos[i][0] - 8).toFixed(1)}px`;
        });
      } else {
        let libre = margen;
        const arriba = piso - altoNota;
        letreros.forEach((li, i) => {
          const [x, y] = puntos[i];
          const ancho = li.offsetWidth;
          const izquierda = Math.min(w - margen - ancho, Math.max(libre, x - 1));
          libre = izquierda + ancho + 20;
          li.style.cssText = `--i:${i};left:${izquierda.toFixed(1)}px;top:${arriba.toFixed(1)}px;--largo:${Math.max(10, arriba - y).toFixed(1)}px;--corre:${(x - izquierda).toFixed(1)}px`;
        });
      }
      /* La imagen de respaldo queda con la misma pose que el dibujo */
      const p0 = encajar(DESPIECE, 1, { x: 0, y: 0, ancho: DESPIECE.ancho, alto: DESPIECE.alto });
      const s = desarmado.escala / p0.escala;
      imagen.style.cssText = `left:${(desarmado.x - p0.x * s).toFixed(1)}px;top:${(desarmado.y - p0.y * s).toFixed(1)}px;width:${(DESPIECE.ancho * s).toFixed(1)}px;transform-origin:${(p0.x * s).toFixed(1)}px ${(p0.y * s).toFixed(1)}px;rotate:${(DESPIECE.rueda - desarmado.rueda).toFixed(4)}rad`;
      pedirCuadro();
    };

    const dibujar = async () => {
      const nuevo = abrirLienzo("motor", {});
      lienzo = nuevo;
      nuevo.elemento.classList.add("taller__lienzo");
      imagen.after(nuevo.elemento);
      const cerrar = () => {
        nuevo.cerrar();
        if (lienzo === nuevo) lienzo = null;
        seccion.dataset.viva = "no";
      };
      nuevo.mandar({ ...caja, pose: poses[0], abre: 0, giro: 0, alerta: 0 });
      try {
        await nuevo.listo;
      } catch (e) {
        cerrar();
        throw e;
      }
      seccion.dataset.viva = "si";
      pedirCuadro();
      return cerrar;
    };
    // Sin lienzo se ven las imágenes del mismo motor, abierto y armado.
    const vida = puedeDibujar() && hayMovimiento() ? vidaDeLienzo(dibujar) : null;

    const quitar = seguirEscena(seccion, (a, ahora, dt) => {
      vida?.seguir(a.falta);
      if (!a.visible || !poses.length) return;
      const paso = Math.max(0, a.paso);
      /* La foto se va detrás de un círculo que nace en el motor */
      const sale = parte(paso, 0.04, 0.62);
      const radio = Math.hypot(caja.ancho, caja.alto);
      tela.style.visibility = sale > 0 ? "visible" : "hidden";
      tela.style.clipPath = sale < 1 ? `circle(${(radio * Math.pow(sale, 1.6)).toFixed(1)}px at ${poses[0].x.toFixed(1)}px ${poses[0].y.toFixed(1)}px)` : "none";
      f.style.scale = mezcla(1.05, 1, tramo(a.paso, -1, 0)).toFixed(4);
      if (!lienzo) return;

      const abre = paso <= 1 ? parte(paso, 0.3, 1) : 1 - parte(paso, 1, 1.62);
      const pose = paso <= 1 ? mezclarPoses(poses[0], poses[1], tramo(paso, 0.06, 0.8)) : mezclarPoses(poses[1], poses[2], tramo(paso, 1.18, 1.96));
      const andando = tramo(paso, 1.5, 2);
      giro += dt * mezcla(0.00045, 0.013, andando);
      const mal = vibra.current > MAXIMO;
      tiembla += (vibra.current / 8 - tiembla) * (1 - Math.exp(-dt / 160));
      const golpe = andando * tiembla * tiembla * pose.escala * 0.055;
      lienzo.mandar({
        ...caja,
        pose: { ...pose, x: pose.x + golpe * Math.sin(ahora * 0.083), y: pose.y + golpe * Math.sin(ahora * 0.121 + 1) },
        abre,
        giro,
        alerta: Math.max(tramo(paso, 0.86, 1) * (1 - tramo(paso, 1.02, 1.3)) * (0.78 + 0.22 * Math.sin(ahora / 260)), mal ? andando * (0.6 + 0.4 * Math.sin(ahora / 210)) : 0),
      });
      lienzo.elemento.style.opacity = tramo(paso, 0.02, 0.2).toFixed(3);
      return paso > 0.02;
    });
    const observador = new ResizeObserver(medir);
    for (const e of [etapa, f, puesto, lista]) observador.observe(e);
    medir();
    return () => {
      quitar();
      observador.disconnect();
      vida?.terminar();
      f.style.scale = "";
      tela.style.clipPath = "";
      tela.style.visibility = "";
      imagen.style.cssText = "";
      [...lista.children].forEach((li, i) => ((li as HTMLElement).style.cssText = `--i:${i}`));
    };
  }, [guiada]);

  const alMedir = React.useCallback((medida: number) => {
    vibra.current = medida;
    pedirCuadro();
  }, []);

  return (
    <Escena ref={escena} id={CLAVE} className="taller" tintas="clara clara clara">
      <div ref={foto} className="taller__foto" data-mueve>
        <Retrato foto={FOTOS.taller} sizes="(max-aspect-ratio: 11/10) 240vw, max(100vw, 150vh)" />
      </div>
      <div className="etiqueta" data-en="0" data-desde="0">
        <div className="etiqueta__cuelga">
          <h2>{S.question}</h2>
        </div>
      </div>
      <div ref={fondo} className="taller__fondo" aria-hidden="true" />
      <div className="taller__despiece">
        <h3 className="taller__titulo" data-en="1" data-desde={0.55}>
          Cada pieza tiene su fecha.
        </h3>
        <div ref={abierto} className="taller__abierto" data-en="1">
          <picture>
            <source type="image/avif" srcSet="/sitio/motor/abierto-800.avif 800w, /sitio/motor/abierto-1500.avif 1500w" sizes="100vw" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/sitio/motor/abierto-1500.webp"
              width={DESPIECE.ancho}
              height={DESPIECE.alto}
              alt="Un motor eléctrico abierto pieza por pieza: rodamiento, rotor, bobinado, carcasa y ventilador"
              loading="lazy"
              decoding="async"
            />
          </picture>
        </div>
        <ul ref={notas} className="taller__notas">
          {NOTAS.map((n, i) => (
            <li key={n.nombre} data-en="1" data-desde={0.8} data-mal={n.mal ? "" : undefined} style={{ "--i": i } as React.CSSProperties}>
              <strong>{n.nombre}</strong>
              <span>{n.que}</span> <span>{n.cada}</span>
              {n.mal && <em>{n.mal}</em>}
            </li>
          ))}
        </ul>
      </div>
      <Modulo clave={CLAVE} en={2} desde={0.5} ventana={(paso) => <VistaMantenimiento paso={paso} tactil alMedir={alMedir} />} />
    </Escena>
  );
}
