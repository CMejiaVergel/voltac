import * as React from "react";
import { CODIGOS, COMBINACIONES, DIBUJOS, ETIQUETAS_ARMADAS, FUNCIONES, GRUPOS, LETRAS, PDF, TOTAL, type Simbolo } from "@/content/simbologia";
import { BuscarSimbolo } from "./BuscarSimbolo";
import "./simbologia.css";

/** Un milímetro de plano, en pixeles: los símbolos guardan su tamaño entre sí, salvo los muy grandes. */
const ESCALA = 3.7;
const TOPE = { ancho: 122, alto: 92 };

function Dibujo({ s: [clave, , , ancho, alto], escala = ESCALA, tope = TOPE }: { s: Simbolo; escala?: number; tope?: typeof TOPE }) {
  const k = Math.min(escala, tope.ancho / ancho, tope.alto / alto);
  return (
    <svg width={Math.round(ancho * k)} height={Math.round(alto * k)} aria-hidden="true">
      <use href={`${DIBUJOS}#${clave}`} />
    </svg>
  );
}

const ENCABEZADOS = ["Letra", "De primera", "Modifica a la primera", "Qué muestra", "Qué hace", "Modifica la función"];
/** Los que mejor muestran cada grupo cuando está cerrado. */
const MUESTRA = 3;

/** Todos los símbolos, por grupos que se abren, con buscador y el PDF para llevar. */
export function Simbologia({ titulo }: { titulo: string }) {
  const id = React.useId();
  return (
    <section className="simbolos" aria-labelledby={id}>
      <header className="simbolos__abre">
        <div>
          <h3 id={id}>{titulo || `${TOTAL} símbolos, con su nombre en español y en inglés`}</h3>
          <p>Las letras y los símbolos de instrumentos, señales y válvulas siguen la práctica de ANSI/ISA-5.1. Los de equipos siguen la de ISO 10628-2 y la costumbre de los planos de proceso.</p>
        </div>
        <a className="simbolos__pdf" href={PDF.ruta} download>
          <b>Descargar en PDF</b>
          <span>
            {PDF.paginas} páginas tamaño carta, {PDF.peso}
          </span>
        </a>
      </header>

      <BuscarSimbolo total={TOTAL}>
        <details className="simbolos__grupo" open>
          <summary>
            <h4>Letras de la norma</h4>
            <span className="simbolos__cuantos">26</span>
          </summary>
          <p className="simbolos__nota">La primera letra dice qué se mide. A veces la sigue un modificador. Las demás dicen qué hace el instrumento. En PDIT-101, P es presión, D es diferencial, I indica y T transmite.</p>
          <div className="simbolos__rueda" tabIndex={0} role="region" aria-label="Letras de la norma">
            <table>
              <thead>
                <tr>
                  {ENCABEZADOS.map((e) => (
                    <th key={e}>{e}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {LETRAS.map(([l, ...resto]) => (
                  <tr key={l}>
                    <th scope="row">{l}</th>
                    {resto.map((c, i) => (
                      <td key={i}>{c}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>

        <details className="simbolos__grupo">
          <summary>
            <h4>Etiquetas ya armadas</h4>
            <span className="simbolos__cuantos">{ETIQUETAS_ARMADAS}</span>
          </summary>
          <p className="simbolos__nota">Cruce lo que se mide con lo que hace el instrumento. Los espacios vacíos son combinaciones que no se usan.</p>
          <div className="simbolos__rueda simbolos__rueda--codigos" tabIndex={0} role="region" aria-label="Etiquetas ya armadas">
            <table>
              <thead>
                <tr>
                  <th>Qué se mide</th>
                  {FUNCIONES.map(([f, n]) => (
                    <th key={f}>
                      {n} <b>{f}</b>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {COMBINACIONES.map(([v, n, ...resto]) => (
                  <tr key={v}>
                    <th scope="row">{n}</th>
                    {resto.map((c, i) => (
                      <td key={i}>{c}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="simbolos__codigos">
            {CODIGOS.map(([c, n]) => (
              <li key={c}>
                <b>{c}</b> {n}
              </li>
            ))}
          </ul>
        </details>

        {GRUPOS.map((g) => (
          <details key={g.clave} className="simbolos__grupo" data-grupo={g.clave} open={g.clave === "instrumentos"}>
            <summary>
              <h4>{g.nombre}</h4>
              <span className="simbolos__muestra">
                {g.simbolos.slice(0, MUESTRA).map((s) => (
                  <Dibujo key={s[0]} s={s} escala={2.2} tope={{ ancho: 58, alto: 36 }} />
                ))}
              </span>
              <span className="simbolos__cuantos">{g.simbolos.length}</span>
            </summary>
            <p className="simbolos__nota">{g.nota}</p>
            <ul className="simbolos__lista">
              {g.simbolos.map((s) => (
                <li key={s[0]}>
                  <i>
                    <Dibujo s={s} />
                  </i>
                  <b>{s[1]}</b> <span lang="en">{s[2]}</span>
                </li>
              ))}
            </ul>
          </details>
        ))}
      </BuscarSimbolo>
      <p className="simbolos__pie">Es una guía hecha por Voltac. No es la norma ni la reemplaza. Si un símbolo no coincide con el de su proyecto, manda la hoja de leyenda.</p>
    </section>
  );
}
