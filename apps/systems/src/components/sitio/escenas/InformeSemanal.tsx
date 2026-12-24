"use client";

import * as React from "react";
import { useAqui } from "../motor/guia";
import { hayMovimiento } from "../motor/modo";

/** Tres semanas inventadas: lo que llega en notas sueltas y lo que dice el informe. */
const SEMANAS = [
  {
    notas: [
      { antes: "Órdenes", dato: "218 a 231", despues: "listas" },
      { antes: "Faltan repuestos en", dato: "232, 233 y 234", despues: "" },
      { antes: "La bomba 3 paró", dato: "2 horas y media", despues: "" },
    ],
    cifras: ["14", "3", "2,5"],
    resumen: "Se atendieron 14 órdenes de trabajo. Quedan 3 abiertas, a la espera de repuestos.",
    dias: [3, 2, 4, 1, 4],
  },
  {
    notas: [
      { antes: "Órdenes", dato: "235 a 243", despues: "listas" },
      { antes: "Falta el sello de la", dato: "244", despues: "" },
      { antes: "La grúa paró", dato: "una hora", despues: "" },
    ],
    cifras: ["9", "1", "1"],
    resumen: "Se atendieron 9 órdenes de trabajo. Queda 1 abierta, a la espera de un repuesto.",
    dias: [2, 1, 3, 2, 1],
  },
  {
    notas: [
      { antes: "Órdenes", dato: "245 a 262", despues: "listas" },
      { antes: "Pendientes,", dato: "ninguna", despues: "" },
      { antes: "La planta", dato: "no paró", despues: "" },
    ],
    cifras: ["18", "0", "0"],
    resumen: "Se atendieron 18 órdenes de trabajo. No quedó ninguna abierta.",
    dias: [4, 3, 5, 2, 4],
  },
];
const TITULOS = ["Atendidas", "Abiertas", "Horas de parada"];
const DIAS = ["L", "M", "M", "J", "V"];

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Las notas de la semana se vuelven un informe con el formato de la empresa. */
export function InformeSemanal() {
  const caja = React.useRef<HTMLDivElement>(null);
  // En el HTML ya viene hecho: quien no tiene movimiento ve el resultado.
  const [semana, setSemana] = React.useState(0);
  const [puestas, setPuestas] = React.useState(3);
  const [aviso, setAviso] = React.useState("");
  const ocupado = React.useRef(false);
  const visto = React.useRef(false);
  const aqui = useAqui("informes", 1);

  const volar = React.useCallback(async (k: number) => {
    const c = caja.current;
    const de = c?.querySelector<HTMLElement>(`[data-nota="${k}"] mark`);
    const a = c?.querySelector<HTMLElement>(`[data-cifra="${k}"]`);
    if (c && de && a) {
      de.animate([{ backgroundSize: "0% 100%" }, { backgroundSize: "100% 100%" }], { duration: 220, fill: "forwards", easing: "ease-out" });
      await espera(170);
      const copia = document.createElement("span");
      copia.className = "viajero";
      copia.textContent = de.textContent;
      c.append(copia);
      const base = c.getBoundingClientRect();
      const r1 = de.getBoundingClientRect();
      const r2 = a.getBoundingClientRect();
      const x = (r: DOMRect) => r.left + r.width / 2 - base.left - copia.offsetWidth / 2;
      const y = (r: DOMRect) => r.top + r.height / 2 - base.top - copia.offsetHeight / 2;
      const cima = Math.min(y(r1), y(r2)) - 30;
      await copia.animate(
        [
          { opacity: 1, transform: `translate3d(${x(r1)}px, ${y(r1)}px, 0)` },
          { opacity: 1, transform: `translate3d(${(x(r1) + x(r2)) / 2}px, ${cima}px, 0) scale(1.12)`, offset: 0.5 },
          { opacity: 1, offset: 0.86 },
          { opacity: 0, transform: `translate3d(${x(r2)}px, ${y(r2)}px, 0) scale(0.9)` },
        ],
        { duration: 640, easing: "cubic-bezier(0.45, 0.05, 0.25, 1)", fill: "forwards" },
      ).finished;
      copia.remove();
    }
    setPuestas((n) => n + 1);
  }, []);

  const hacer = React.useCallback(
    async (n: number) => {
      if (ocupado.current) return;
      ocupado.current = true;
      if (hayMovimiento()) {
        setPuestas(0);
        await espera(180);
        setSemana(n);
        await espera(560);
        await Promise.all([0, 1, 2].map((k) => espera(k * 230).then(() => volar(k))));
      } else {
        setSemana(n);
        setPuestas(3);
      }
      setAviso(SEMANAS[n].resumen);
      ocupado.current = false;
    },
    [volar],
  );

  // La primera vez se arma solo, cuando la hoja ya está a la vista.
  React.useEffect(() => {
    if (!aqui || visto.current) return;
    setPuestas(0);
    const reloj = window.setTimeout(() => {
      visto.current = true;
      void hacer(0);
    }, 700);
    return () => window.clearTimeout(reloj);
  }, [aqui, hacer]);

  const s = SEMANAS[semana];
  return (
    <div ref={caja} className="semanal" data-hecho={puestas >= 3 ? "si" : "no"}>
      <ul key={semana} className="notas" aria-label="Notas de la semana">
        {s.notas.map((n, k) => (
          <li key={k} data-nota={k}>
            {n.antes} <mark>{n.dato}</mark> {n.despues}
          </li>
        ))}
      </ul>

      <div className="hoja">
        <p className="hoja__logo">Su logo</p>
        <h4>Informe semanal de mantenimiento</h4>
        <p className="hoja__resumen">{s.resumen}</p>
        <dl>
          {TITULOS.map((t, k) => (
            <div key={t}>
              <dt>{t}</dt>
              <dd data-cifra={k} data-puesta={k < puestas ? "si" : "no"}>
                {s.cifras[k]}
              </dd>
            </div>
          ))}
        </dl>
        <figure>
          <figcaption>Órdenes atendidas por día</figcaption>
          <ol>
            {s.dias.map((n, k) => (
              <li key={k} style={{ "--alto": n / 5 } as React.CSSProperties}>
                <b>{n}</b>
                <i />
                <span>{DIAS[k]}</span>
              </li>
            ))}
          </ol>
        </figure>
        <p className="hoja__pie">
          <button type="button" className="boton boton--linea" onClick={() => void hacer((semana + 1) % SEMANAS.length)}>
            Hacer el de otra semana
          </button>
          <span className="ejemplo">Datos de ejemplo</span>
        </p>
      </div>
      <p className="solo-lector" aria-live="polite">
        {aviso}
      </p>
    </div>
  );
}
