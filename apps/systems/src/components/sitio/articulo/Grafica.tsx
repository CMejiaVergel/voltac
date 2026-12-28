"use client";

import * as React from "react";
import { T } from "./T";
import { useALaVista } from "./useALaVista";

/** Se distinguen entre sí también para quien no diferencia el rojo del verde. */
const COLORES = ["#0a57f5", "#ee1550", "#5b3bd1"];
const escribe = (n: number) => (Number.isFinite(n) ? n.toLocaleString("es-CO", { maximumFractionDigits: 2 }) : "");
const con = (n: number, unidad: string) => (unidad === "%" ? `${escribe(n)}\u00a0%` : `${escribe(n)}${unidad ? `\u00a0${unidad}` : ""}`);

interface Props {
  titulo: string;
  forma: string;
  unidad: string;
  series: string[];
  nombres: string[];
  valores: number[][];
}

/** Barras o líneas. Los números también están en una tabla, para quien los quiera leer o copiar. */
export function Grafica({ titulo, forma, unidad, series, nombres, valores }: Props) {
  const [aqui, vista] = useALaVista<HTMLElement>("-12% 0px", true);
  return (
    <figure ref={aqui} className="grafica__todo" data-vista={vista ? "" : undefined}>
      {titulo && <T como="figcaption" de={titulo} />}
      {series.length > 1 && (
        <ul className="grafica__leyenda">
          {series.map((s, i) => (
            <li key={i}>
              <i style={{ background: COLORES[i] }} data-forma={forma} /> {s}
            </li>
          ))}
        </ul>
      )}
      {forma === "linea" ? <Lineas {...{ titulo, unidad, series, nombres, valores }} /> : <Barras {...{ unidad, series, nombres, valores }} />}
      <details className="grafica__numeros">
        <summary>Ver los números</summary>
        <div className="tabla">
          <table>
            <thead>
              <tr>
                <th></th>
                {series.map((s, i) => (
                  <th key={i}>
                    {s}
                    {unidad && ` (${unidad})`}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {nombres.map((n, i) => (
                <tr key={i}>
                  <th>{n}</th>
                  {valores[i].map((v, j) => (
                    <td key={j}>{escribe(v)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

function Barras({ unidad, series, nombres, valores }: Omit<Props, "titulo" | "forma">) {
  const mayor = Math.max(...valores.flat().filter(Number.isFinite), 0) || 1;
  return (
    <div className="barras" aria-hidden="true">
      {nombres.map((n, i) => (
        <div key={i} className="barras__fila">
          <p>{n}</p>
          <div>
            {valores[i].map((v, j) => (
              <span key={j} className="barras__valor" title={series.length > 1 ? `${series[j]}: ${con(v, unidad)}` : undefined} style={{ "--v": Math.max(0, v) / mayor, "--c": COLORES[j], "--i": i } as React.CSSProperties}>
                <i />
                <b>{con(v, unidad)}</b>
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** De 0 al siguiente número redondo, con cuatro o cinco renglones. */
function escala(mayor: number, menor: number) {
  const bruto = (mayor - Math.min(0, menor)) / 4 || 1;
  const base = 10 ** Math.floor(Math.log10(bruto));
  const paso = [1, 2, 2.5, 5, 10].map((k) => k * base).find((k) => k >= bruto)!;
  const desde = Math.floor(Math.min(0, menor) / paso) * paso;
  const renglones: number[] = [];
  for (let v = desde; v < mayor + paso * 0.999; v += paso) renglones.push(Number(v.toFixed(10)));
  return { desde, hasta: renglones[renglones.length - 1], renglones };
}

const ALTO = 340;
function Lineas({ titulo, unidad, series, nombres, valores }: Omit<Props, "forma">) {
  const caja = React.useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = React.useState(720);
  const [en, setEn] = React.useState<number | null>(null);
  React.useEffect(() => {
    if (!caja.current) return;
    const o = new ResizeObserver(([e]) => setAncho(Math.max(260, Math.round(e.contentRect.width))));
    o.observe(caja.current);
    return () => o.disconnect();
  }, []);

  const todos = valores.flat().filter(Number.isFinite);
  const { desde, hasta, renglones } = escala(Math.max(...todos), Math.min(...todos));
  const izq = Math.max(...renglones.map((r) => escribe(r).length)) * 8.6 + 14;
  /** Hasta dónde llega cada línea: la de lo real se queda en hoy. */
  const ultimo = series.map((_, j) => valores.reduce((s, f, i) => (Number.isFinite(f[j]) ? i : s), 0));
  const x = (i: number) => izq + (i / Math.max(1, nombres.length - 1)) * (ancho - izq - 14);
  const y = (v: number) => 14 + (1 - (v - desde) / (hasta - desde || 1)) * (ALTO - 14 - 34);
  const cada = Math.ceil((nombres.length * Math.max(...nombres.map((n) => n.length)) * 8.4 + nombres.length * 14) / (ancho - izq));
  const mirar = (clientX: number) => {
    const r = caja.current!.getBoundingClientRect();
    const t = (clientX - r.left - izq) / (ancho - izq - 14);
    setEn(Math.min(nombres.length - 1, Math.max(0, Math.round(t * (nombres.length - 1)))));
  };

  return (
    <div
      ref={caja}
      className="lineas"
      onPointerMove={(e) => mirar(e.clientX)}
      onPointerDown={(e) => mirar(e.clientX)}
      onPointerLeave={() => setEn(null)}
    >
      <svg width={ancho} height={ALTO} viewBox={`0 0 ${ancho} ${ALTO}`} role="img" aria-label={`${titulo}. Los números están en la tabla de abajo.`}>
        {renglones.map((r) => (
          <g key={r}>
            <path className="lineas__renglon" d={`M${izq} ${y(r)}H${ancho}`} data-cero={r === 0 ? "" : undefined} />
            <text x={izq - 10} y={y(r) + 5} textAnchor="end">
              {escribe(r)}
            </text>
          </g>
        ))}
        {nombres.map((n, i) =>
          i % cada === 0 || i === nombres.length - 1 ? (
            <text key={i} x={x(i)} y={ALTO - 6} textAnchor={i === 0 ? "start" : i === nombres.length - 1 ? "end" : "middle"} opacity={i === nombres.length - 1 && i % cada && i % cada < cada * 0.7 ? 0 : 1}>
              {n}
            </text>
          ) : null,
        )}
        {en !== null && <path className="lineas__guia" d={`M${x(en)} 8V${ALTO - 30}`} />}
        {series.map((_, j) => (
          <g key={j} style={{ color: COLORES[j] }}>
            <path className="lineas__trazo" pathLength={1} d={valores.slice(0, ultimo[j] + 1).map((f, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(f[j]).toFixed(1)}`).join("")} />
            <circle className="lineas__fin" cx={x(ultimo[j])} cy={y(valores[ultimo[j]][j])} r="5" />
            {en !== null && en <= ultimo[j] && <circle className="lineas__punto" cx={x(en)} cy={y(valores[en][j])} r="6" />}
          </g>
        ))}
      </svg>
      {en !== null && (
        <div className="lineas__lee" style={{ left: `clamp(0px, ${x(en) - 90}px, ${ancho - 180}px)` }} aria-hidden="true">
          <p>{nombres[en]}</p>
          <ul>
            {series.map((s, j) => en <= ultimo[j] && (
              <li key={j}>
                <i style={{ background: COLORES[j] }} />
                {series.length > 1 && <span>{s}</span>} <b>{con(valores[en][j], unidad)}</b>
              </li>
            ))}
          </ul>
        </div>
      )}
      {unidad && <p className="lineas__unidad">{unidad === "%" ? "Porcentaje" : unidad.charAt(0).toUpperCase() + unidad.slice(1)}</p>}
    </div>
  );
}
