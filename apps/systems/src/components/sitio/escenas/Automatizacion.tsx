"use client";

import * as React from "react";
import Link from "next/link";
import { FOTOS } from "@/content/imagenes";
import { SERVICES } from "@/content/services";
import { Retrato } from "../Retrato";
import { Rotulo } from "../Rotulo";
import { hayMovimiento } from "../motor/recorrido";
import "./automatizacion.css";

const SERVICIO = SERVICES.find((s) => s.slug === "automatizacion-trabajo-repetitivo")!;

/** Facturas inventadas para la demostración. El IVA es el 19 % del subtotal. */
const FACTURAS = [
  { fecha: "14/09", proveedor: "Ferretería", detalle: "Tornillería y soldadura", numero: "FE 1043", subtotal: 1280000 },
  { fecha: "14/09", proveedor: "Repuestos", detalle: "Sellos para bomba", numero: "RB 778", subtotal: 3460000 },
  { fecha: "15/09", proveedor: "Dotación", detalle: "Cascos y guantes", numero: "DT 2219", subtotal: 940000 },
  { fecha: "15/09", proveedor: "Transporte", detalle: "Flete a planta", numero: "TR 506", subtotal: 1750000 },
  { fecha: "16/09", proveedor: "Eléctricos", detalle: "Cable y borneras", numero: "EL 3381", subtotal: 2120000 },
].map((f) => ({ ...f, iva: f.subtotal * 0.19, total: f.subtotal * 1.19 }));

const CAMPOS = ["fecha", "proveedor", "numero", "subtotal", "iva", "total"] as const;
type Campo = (typeof CAMPOS)[number];

const pesos = (n: number) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const valor = (f: (typeof FACTURAS)[number], c: Campo) => (typeof f[c] === "number" ? pesos(f[c] as number) : String(f[c]));

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Inclinación de la factura sobre la mesa. */
const GIRO = -1.6;
/** Lo que la copia que viaja hereda del dato, para nacer calcada encima. */
const LETRA = ["fontSize", "fontWeight", "fontStretch", "lineHeight", "letterSpacing"] as const;

export function Automatizacion() {
  const mesa = React.useRef<HTMLDivElement>(null);
  const papel = React.useRef<HTMLDivElement>(null);
  // Lo que se pide mientras una factura va en camino espera su turno.
  const turno = React.useRef<Promise<void>>(Promise.resolve());
  const enFila = React.useRef(0);
  // En el HTML el registro ya viene lleno: quien no tiene movimiento ve el resultado.
  const [llenas, setLlenas] = React.useState(3);
  const [actual, setActual] = React.useState(2);
  const [aviso, setAviso] = React.useState("");
  const llenasRef = React.useRef(3);

  const pasar = React.useCallback(async (i: number) => {
    const m = mesa.current;
    const p = papel.current;
    if (!m || !p) return;
    if (!hayMovimiento()) {
      setActual(i);
      setLlenas(i + 1);
      llenasRef.current = i + 1;
      return;
    }
    await p.animate([{ transform: `rotate(${GIRO}deg)`, opacity: 1 }, { transform: "translate3d(-9%, 6%, 0) rotate(-7deg)", opacity: 0 }], {
      duration: 260,
      easing: "ease-in",
      fill: "forwards",
    }).finished;
    // La siguiente llega sin subrayar.
    p.querySelectorAll("[data-campo]").forEach((e) => e.getAnimations().forEach((a) => a.cancel()));
    setActual(i);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    p.getAnimations().forEach((a) => a.cancel());
    await p.animate(
      [{ transform: "translate3d(4%, 26%, 0) rotate(3deg)", opacity: 0 }, { transform: `rotate(${GIRO}deg)`, opacity: 1 }],
      { duration: 460, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    ).finished;

    // Las copias se crean y se miden todas juntas, antes de mover nada.
    const pares = CAMPOS.flatMap((c) => {
      const de = p.querySelector<HTMLElement>(`[data-campo="${c}"]`);
      const a = m.querySelector<HTMLElement>(`[data-fila="${i}"] [data-celda="${c}"] span`);
      if (!de || !a || !a.offsetParent) return [];
      const letra = getComputedStyle(de);
      const copia = document.createElement("span");
      copia.className = "viajero";
      copia.textContent = de.textContent;
      for (const rasgo of LETRA) copia.style[rasgo] = letra[rasgo];
      return [{ de, a, copia, escala: parseFloat(getComputedStyle(a).fontSize) / parseFloat(letra.fontSize) }];
    });
    m.append(...pares.map((x) => x.copia));
    const base = m.getBoundingClientRect();
    // De centro a centro: así la inclinación de la factura no descuadra la salida.
    const viajes = pares.map((x) => {
      const r1 = x.de.getBoundingClientRect();
      const r2 = x.a.getBoundingClientRect();
      const izq = base.left + x.copia.offsetWidth / 2;
      const sup = base.top + x.copia.offsetHeight / 2;
      return {
        ...x,
        x1: r1.left + r1.width / 2 - izq,
        y1: r1.top + r1.height / 2 - sup,
        x2: r2.left + r2.width / 2 - izq,
        y2: r2.top + r2.height / 2 - sup,
      };
    });
    await Promise.all(
      viajes.map(async ({ de, a, copia, escala, x1, y1, x2, y2 }, k) => {
        const inicio = k * 105;
        de.animate([{ backgroundSize: "0% 100%" }, { backgroundSize: "100% 100%" }], {
          duration: 190,
          delay: inicio,
          fill: "both",
          easing: "ease-out",
        });
        const cima = Math.min(y1, y2) - 34;
        await copia.animate(
          [
            { opacity: 1, transform: `translate3d(${x1}px, ${y1}px, 0) rotate(${GIRO}deg) scale(1)` },
            { opacity: 1, transform: `translate3d(${(x1 + x2) / 2}px, ${cima}px, 0) rotate(0deg) scale(${0.58 * (1 + escala)})`, offset: 0.5 },
            { opacity: 1, transform: `translate3d(${x2}px, ${y2}px, 0) rotate(0deg) scale(${escala})` },
          ],
          { duration: 620, delay: inicio + 150, easing: "cubic-bezier(0.45, 0.05, 0.25, 1)", fill: "forwards" },
        ).finished;
        a.style.opacity = "1";
        await copia.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: "forwards" }).finished;
        copia.remove();
      }),
    );
    setLlenas(i + 1);
    llenasRef.current = i + 1;
  }, []);

  // Cuando React ya marcó la fila como llena, sobra la opacidad puesta a mano.
  React.useLayoutEffect(() => {
    mesa.current?.querySelectorAll<HTMLElement>("[data-celda] span").forEach((s) => (s.style.opacity = ""));
  }, [llenas]);

  React.useEffect(() => {
    const m = mesa.current;
    if (!m || !hayMovimiento()) return;
    let vivo = true;
    const vista = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        vista.disconnect();
        turno.current = turno.current.then(async () => {
          setLlenas(0);
          for (let i = 0; i < 3 && vivo; i++) await pasar(i);
        });
      },
      { threshold: 0.55 },
    );
    vista.observe(m);
    return () => {
      vivo = false;
      vista.disconnect();
    };
  }, [pasar]);

  const otra = () => {
    if (enFila.current >= 3) return;
    enFila.current++;
    turno.current = turno.current.then(async () => {
      let i = llenasRef.current;
      if (i >= FACTURAS.length) {
        i = 0;
        setLlenas(0);
      }
      await pasar(i);
      setAviso(`Factura ${FACTURAS[i].numero} registrada por ${pesos(FACTURAS[i].total)} pesos.`);
      // Con el registro lleno, un respiro para alcanzar a verlo antes de empezar otro.
      if (i === FACTURAS.length - 1) await espera(900);
      enFila.current--;
    });
  };

  const f = FACTURAS[actual];
  const suma = FACTURAS.slice(0, llenas).reduce((s, x) => s + x.total, 0);

  return (
    <section className="automatizacion" id="automatizacion" data-momento="automatizacion" data-luego="">
      <div className="archivo">
        <Retrato foto={FOTOS.archivo} sizes="(max-aspect-ratio: 11/10) 210vw, 100vw" className="archivo__foto" />
        <Rotulo id="automatizacion">{SERVICIO.title}</Rotulo>
        <blockquote className="cita">{SERVICIO.quote}</blockquote>
      </div>

      <div ref={mesa} className="mesa">
        <div ref={papel} className="factura" aria-hidden="true">
          <p className="factura__tipo">Factura electrónica de venta</p>
          <p className="factura__numero" data-campo="numero">
            {f.numero}
          </p>
          <dl>
            <div>
              <dt>Fecha</dt>
              <dd>
                <span data-campo="fecha">{f.fecha}</span>
              </dd>
            </div>
            <div>
              <dt>Proveedor</dt>
              <dd>
                <span data-campo="proveedor">{f.proveedor}</span>
              </dd>
            </div>
          </dl>
          <p className="factura__detalle">{f.detalle}</p>
          <dl>
            <div>
              <dt>Subtotal</dt>
              <dd>
                <span data-campo="subtotal">{pesos(f.subtotal)}</span>
              </dd>
            </div>
            <div>
              <dt>IVA 19 %</dt>
              <dd>
                <span data-campo="iva">{pesos(f.iva)}</span>
              </dd>
            </div>
            <div className="factura__total">
              <dt>Total</dt>
              <dd>
                <span data-campo="total">{pesos(f.total)}</span>
              </dd>
            </div>
          </dl>
        </div>

        <div className="libro">
          <table>
            <caption>
              Registro de facturas <small>Datos de ejemplo</small>
            </caption>
            <thead>
              <tr>
                <th scope="col">Fecha</th>
                <th scope="col">Proveedor</th>
                <th scope="col">Factura</th>
                <th scope="col">Subtotal</th>
                <th scope="col">IVA</th>
                <th scope="col">Total</th>
              </tr>
            </thead>
            <tbody>
              {FACTURAS.map((x, i) => (
                <tr key={x.numero} data-fila={i} className={i < llenas ? undefined : "vacia"} aria-hidden={i < llenas ? undefined : true}>
                  {CAMPOS.map((c) => (
                    <td key={c} data-celda={c}>
                      <span>{valor(x, c)}</span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="libro__total">
            Total registrado <strong>{pesos(suma)}</strong>
          </p>
          <div className="libro__pie">
            <button type="button" className="boton boton--linea" onClick={otra}>
              Pasar otra factura
            </button>
            <p>{SERVICIO.practice[5]}.</p>
          </div>
          <p className="solo-lector" aria-live="polite">
            {aviso}
          </p>
        </div>
      </div>
      <p className="automatizacion__mas">
        <Link href={`/servicios#${SERVICIO.slug}`} className="enlace">
          Ver en detalle
        </Link>
      </p>
    </section>
  );
}
