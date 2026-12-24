"use client";

import * as React from "react";
import Link from "next/link";
import { FOTOS } from "@/content/imagenes";
import { SERVICES } from "@/content/services";
import { horaTexto, momento } from "@/content/jornada";
import { Retrato } from "../Retrato";
import { Rotulo } from "../Rotulo";
import { pedirCuadro } from "../motor/cuadro";
import { fotoViva } from "../motor/foto-viva";
import { traerMapa } from "../motor/gl";
import "./operaciones.css";

const SERVICIO = SERVICES.find((s) => s.slug === "operaciones-y-cumplimiento")!;

const LIMITE = 80;
const INICIAL = 46;
const bares = (v: number) => (v / 10).toFixed(1).replace(".", ",");

/** Luz que corre por dentro del tubo. El mapa dice hacia dónde y qué tan al centro va cada píxel. */
const DIBUJO = `
uniform sampler2D uMapa;
uniform sampler2D uMascara;
uniform float uCorre;
uniform float uNivel;
uniform float uAlerta;
uniform float uPulso;
vec4 pintar(vec2 uv, vec2 px) {
  float m = texture(uMascara, uv).r;
  vec2 c = texture(uMapa, uv).rg;
  if (m < 0.02) return vec4(0.0);
  float ancho = c.g * 2.0 - 1.0;
  float perfil = sqrt(max(0.0, 1.0 - ancho * ancho));
  float x = c.r * 30.0 - uCorre;
  float vetas = ruido(vec2(x * 0.9, c.g * 3.2)) * 0.6 + ruido(vec2(x * 2.6 + 9.0, c.g * 7.0)) * 0.4;
  float golpe = pow(0.5 + 0.5 * sin(x * 1.35 + sin(x * 0.31) * 1.7), 7.0);
  float brillo = (smoothstep(0.46, 0.92, vetas) * 0.62 + golpe * 0.62) * perfil * uNivel;
  vec3 luz = mix(vec3(1.0, 0.70, 0.74), vec3(1.0, 0.92, 0.55), uAlerta) * brillo * 0.72;
  // Fuera de límite, el tubo entero pasa a ámbar y late.
  float a = uAlerta * (0.62 + 0.24 * uPulso);
  vec3 tubo = texture(uFoto, uv).rgb;
  float sombra = 0.35 + 0.85 * max(tubo.r, max(tubo.g, tubo.b));
  vec3 ambar = vec3(1.0, 0.56, 0.02) * sombra;
  return vec4((ambar * a + luz) * m, a * m);
}`;

interface Registro {
  id: number;
  hora: string;
  texto: string;
  alerta: boolean;
}

export function Operaciones() {
  const escena = React.useRef<HTMLElement>(null);
  const caja = React.useRef<HTMLDivElement>(null);
  const img = React.useRef<HTMLImageElement>(null);
  const valor = React.useRef(INICIAL);
  const tocado = React.useRef(false);
  const [apertura, setApertura] = React.useState(INICIAL);
  const [registros, setRegistros] = React.useState<Registro[]>([
    { id: 0, hora: horaTexto(momento("operaciones").minutos), texto: "Presión normal", alerta: false },
  ]);
  const alerta = apertura > LIMITE;
  const previa = React.useRef(false);
  const cuenta = React.useRef(0);

  React.useEffect(() => {
    if (!escena.current || !caja.current || !img.current) return;
    let corre = 0;
    let nivel = 0;
    let rojo = 0;
    return fotoViva({
      escena: escena.current,
      caja: caja.current,
      img: img.current,
      dibujo: DIBUJO,
      uniformes: ["uCorre", "uNivel", "uAlerta", "uPulso"],
      texturas: async () => {
        const [mapa, mascara] = await Promise.all([
          traerMapa("/sitio/tubo/mapa.webp"),
          traerMapa("/sitio/tubo/mascara.webp"),
        ]);
        return { uMapa: { fuente: mapa }, uMascara: { fuente: mascara, unCanal: true } };
      },
      paso: (r, ahora, dt) => {
        const v = valor.current / 100;
        const k = 1 - Math.exp(-dt / 220);
        nivel += ((v < 0.02 ? 0 : 0.35 + v * 0.65) - nivel) * k;
        rojo += ((valor.current > LIMITE ? 1 : 0) - rojo) * k;
        corre += dt * 0.0062 * v;
        return {
          valores: { uCorre: corre, uNivel: nivel, uAlerta: rojo, uPulso: 0.5 + 0.5 * Math.sin(ahora / 170) },
          seguir: r.visible,
        };
      },
    });
  }, []);

  const mover = (v: number) => {
    tocado.current = true;
    valor.current = v;
    setApertura(v);
    pedirCuadro();
    const fuera = v > LIMITE;
    if (fuera === previa.current) return;
    previa.current = fuera;
    cuenta.current += 1;
    const id = cuenta.current;
    setRegistros((r) =>
      [
        {
          id,
          hora: horaTexto(momento("operaciones").minutos + id * 2),
          texto: fuera ? "Presión sobre el límite. Se avisó al responsable" : "Presión normal. El dato quedó en el historial",
          alerta: fuera,
        },
        ...r,
      ].slice(0, 3),
    );
  };

  return (
    <section ref={escena} className="operaciones" id="operaciones" data-momento="operaciones">
      <div ref={caja} className="planta">
        <Retrato foto={FOTOS.tubo} refImg={img} sizes="(max-aspect-ratio: 11/10) 240vw, 100vw" className="planta__foto" />
      </div>

      <Rotulo id="operaciones">{SERVICIO.title}</Rotulo>

      <div className="tablero">
        <blockquote className="cita">{SERVICIO.quote}</blockquote>
        <div className="valvula" data-alerta={alerta ? "si" : undefined} style={{ "--v": apertura } as React.CSSProperties}>
          <div className="valvula__lectura">
            <label htmlFor="valvula">Abra la válvula</label>
            <output htmlFor="valvula">
              {bares(apertura)} <span>bar</span>
            </output>
          </div>
          <div className="valvula__control">
            <input
              id="valvula"
              type="range"
              min={0}
              max={100}
              value={apertura}
              aria-valuetext={`${bares(apertura)} bar${alerta ? ", sobre el límite" : ""}`}
              onChange={(e) => mover(Number(e.target.value))}
            />
            <svg className="valvula__rueda" viewBox="-26 -26 52 52" aria-hidden="true">
              <circle r="21" fill="none" stroke="currentColor" strokeWidth="6" />
              <path d="M0-20V20M-17.3-10 17.3 10M-17.3 10 17.3-10" stroke="currentColor" strokeWidth="4.5" />
              <circle r="6.5" fill="currentColor" />
            </svg>
            <span className="valvula__limite" aria-hidden="true">
              límite
            </span>
          </div>
          <ol className="valvula__registro" aria-live="polite">
            {registros.map((r) => (
              <li key={r.id} data-alerta={r.alerta ? "si" : undefined}>
                <time>{r.hora}</time> {r.texto}
              </li>
            ))}
          </ol>
          <p className="valvula__nota">Datos de ejemplo.</p>
        </div>
      </div>

      <div className="operaciones__practica">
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
