import Image from "next/image";
import { filas, numero, rejilla, texto, type Datos } from "@/lib/articulo/bloques";
import { piezaDe } from "@/lib/articulo/piezas";
import { ancla, parrafos } from "@/lib/articulo/texto";
import { Grafica } from "./Grafica";
import { Interactivo } from "./Interactivo";
import { Lista } from "./Lista";
import { Simbologia } from "./Simbologia";
import { T } from "./T";
import { Video } from "./Video";
import { Vistazo } from "./Vistazo";
import "./bloques.css";

const Parrafos = ({ de, className }: { de: string; className?: string }) => <div className={className} dangerouslySetInnerHTML={{ __html: parrafos(de) }} />;
const Fuente = ({ d }: { d: Datos }) => (texto(d, "fuente") ? <T como="p" className="fuente" de={`Fuente: ${texto(d, "fuente")}`} /> : null);

const NOMBRE_NOTA: Record<string, string> = { dato: "Dato", ojo: "Ojo", ejemplo: "Ejemplo" };

/** Hasta dónde llega cada bloque: la columna del texto, también el margen, o la página de lado a lado. */
export function anchoDe(tipo: string, d: Datos): "texto" | "ancho" | "toda" {
  if (tipo === "interactivo" || tipo === "quantycs" || tipo === "simbologia") return "toda";
  if (tipo === "figura") return texto(d, "ancho") === "toda" ? "toda" : texto(d, "ancho") === "ancha" ? "ancho" : "texto";
  return ["tabla", "grafica", "cifras", "linea", "video"].includes(tipo) ? "ancho" : "texto";
}

/** Un bloque del artículo, dibujado con los mismos datos que se llenaron en el panel. */
export function Bloque({ tipo, datos: d, id, slug, n }: { tipo: string; datos: Datos; id?: string; slug: string; n: number }) {
  switch (tipo) {
    case "nota": {
      const clase = texto(d, "clase");
      return (
        <aside className="nota-lado" data-clase={clase}>
          <p className="nota-lado__titulo">{texto(d, "titulo") ? <T de={texto(d, "titulo")} /> : NOMBRE_NOTA[clase]}</p>
          <Parrafos de={texto(d, "texto")} />
        </aside>
      );
    }
    case "pasos": {
      // Sin título propio, cada paso queda justo debajo del subtítulo de la sección.
      const nivel = texto(d, "titulo") ? "h4" : "h3";
      return (
        <div className="pasos-nota">
          {texto(d, "titulo") && <T como="h3" de={texto(d, "titulo")} />}
          <ol>
            {filas(d, "pasos").map((p, i) => (
              <li key={i}>
                <T como={nivel} de={texto(p, "titulo")} />
                <Parrafos de={texto(p, "texto")} />
              </li>
            ))}
          </ol>
        </div>
      );
    }
    case "linea": {
      const nivel = texto(d, "titulo") ? "h4" : "h3";
      return (
        <div className="linea">
          {texto(d, "titulo") && <T como="h3" de={texto(d, "titulo")} />}
          <ol>
            {filas(d, "fechas").map((f, i) => (
              <li key={i} data-clave={texto(f, "clase") === "clave" ? "" : undefined}>
                <p className="linea__cuando">{texto(f, "cuando")}</p>
                <div>
                  <T como={nivel} de={texto(f, "titulo")} />
                  {texto(f, "texto") && <T como="p" de={texto(f, "texto")} />}
                </div>
              </li>
            ))}
          </ol>
        </div>
      );
    }
    case "lista":
      return <Lista clave={`${slug}-${ancla(texto(d, "titulo")) || n}`} titulo={texto(d, "titulo")} cosas={filas(d, "cosas").map((c) => ({ titulo: texto(c, "titulo"), texto: texto(c, "texto") }))} />;
    case "formula":
      return (
        <div className="formula">
          <T como="p" className="formula__cuenta" de={texto(d, "formula")} />
          {texto(d, "texto") && <Parrafos de={texto(d, "texto")} />}
        </div>
      );
    case "cifras":
      return (
        <div className="cifras">
          <dl>
            {filas(d, "cifras").map((c, i) => (
              <div key={i}>
                <dt>{texto(c, "texto")}</dt>
                <dd>{texto(c, "valor")}</dd>
              </div>
            ))}
          </dl>
          <Fuente d={d} />
        </div>
      );
    case "tabla": {
      const [cabeza, ...resto] = rejilla(d);
      if (!cabeza) return null;
      // Una de números se sigue leyendo como tabla en el celular; las de frases pasan a fichas.
      const corta = cabeza.length <= 8 && [cabeza, ...resto].every((f) => f.slice(1).every((c) => c.length <= 7));
      return (
        <div className="tabla" data-corta={corta ? "" : undefined}>
          <table>
            {texto(d, "titulo") && <T como="caption" de={texto(d, "titulo")} />}
            <thead>
              <tr>
                {cabeza.map((c, j) => (
                  <T key={j} como="th" de={c} />
                ))}
              </tr>
            </thead>
            <tbody>
              {resto.map((f, i) => (
                <tr key={i}>
                  {f.map((c, j) => (j ? <td key={j} data-t={/[?:]$/.test(cabeza[j]) ? cabeza[j] : `${cabeza[j]}:`}><T de={c} /></td> : <T key={j} como="th" de={c} />))}
                </tr>
              ))}
            </tbody>
          </table>
          <Fuente d={d} />
        </div>
      );
    }
    case "grafica": {
      const [cabeza, ...resto] = rejilla(d);
      if (!cabeza) return null;
      return (
        <div className="grafica">
          <Grafica titulo={texto(d, "titulo")} forma={texto(d, "forma")} unidad={texto(d, "unidad")} series={cabeza.slice(1)} nombres={resto.map((f) => f[0])} valores={resto.map((f) => f.slice(1).map(numero))} />
          <Fuente d={d} />
        </div>
      );
    }
    case "figura": {
      const pie = texto(d, "pie");
      const credito = texto(d, "credito");
      return (
        <figure className="figura" data-ancho={texto(d, "ancho")}>
          <Image src={texto(d, "foto")} alt={texto(d, "alt")} width={1600} height={1067} sizes={anchoDe("figura", d) === "toda" ? "100vw" : "(max-width: 900px) 100vw, 70vw"} />
          {(pie || credito) && <T como="figcaption" de={[pie, credito && `Foto: ${credito}`].filter(Boolean).join(" ")} />}
        </figure>
      );
    }
    case "video":
      return <Video url={texto(d, "url")} titulo={texto(d, "titulo")} texto={texto(d, "texto")} portada={texto(d, "portada")} dura={texto(d, "dura")} />;
    case "interactivo": {
      const pieza = piezaDe(texto(d, "pieza"));
      return pieza ? <Interactivo pieza={texto(d, "pieza")} titulo={texto(d, "titulo") || pieza.titulo} pie={texto(d, "pie")} alterno={pieza.alterno} /> : null;
    }
    case "quantycs":
      return (
        <Vistazo
          id={id}
          modulo={texto(d, "modulo")}
          vistazo={texto(d, "vistazo")}
          titulo={texto(d, "titulo")}
          texto={parrafos(texto(d, "texto"))}
          pasos={filas(d, "pasos").map((p) => ({ verbo: texto(p, "verbo"), texto: texto(p, "texto") }))}
        />
      );
    case "simbologia":
      return <Simbologia titulo={texto(d, "titulo")} />;
    case "preguntas":
      return (
        <section className="preguntas-nota" aria-labelledby={id}>
          <h2 id={id}>Preguntas frecuentes</h2>
          {filas(d, "preguntas").map((f, i) => (
            <details key={i}>
              <summary>
                <T como="h3" de={texto(f, "p")} />
              </summary>
              <Parrafos className="texto" de={texto(f, "r")} />
            </details>
          ))}
        </section>
      );
    default:
      return null;
  }
}
