import { aSeccion, bloqueDe, type Datos } from "./bloques";
import type { ClaveTipo } from "./tonos";

/**
 * Por dónde empezar un artículo. Cada una trae el orden que mejor se encuentra y se lee, con lo que
 * hay que escribir entre corchetes. La página no deja publicar mientras quede alguno.
 */
export interface Plantilla {
  nombre: string;
  para: string;
  tipo: ClaveTipo;
  cuerpo: string;
}

const h = (t: string) => `<h2>${t}</h2>`;
const p = (t: string) => `<p>${t}</p>`;
const b = (tipo: string, d: Datos = {}) => aSeccion(tipo, { ...bloqueDe(tipo)!.nuevo(), ...d });

export const PLANTILLAS: Plantilla[] = [
  {
    nombre: "Explicación",
    para: "«¿Qué es una caldera?», «¿Cómo se lee un plano?»",
    tipo: "explicacion",
    cuerpo: [
      p("[Cuenta en qué momento alguien se hace esta pregunta. Tres frases bastan.]"),
      h("Cómo funciona"),
      p("[Escribe cómo funciona, de principio a fin, con palabras de todos los días.]"),
      b("interactivo"),
      h("[Pon aquí las clases que hay]"),
      b("tabla", { filas: [["", "[Pon la primera]", "[Pon la segunda]"], ["Cómo es", "", ""], ["Cuándo conviene", "", ""]] }),
      h("Qué hay que revisar"),
      p("[Di qué se revisa, cada cuánto y quién lo hace. Si lo pide una norma, enlázala.]"),
      b("quantycs"),
      b("preguntas"),
    ].join(""),
  },
  {
    nombre: "Norma",
    para: "Qué cambió, a quién le toca y para cuándo.",
    tipo: "norma",
    cuerpo: [
      p("[Di qué norma es, de qué fecha y qué cambia. Enlaza el texto oficial.]"),
      h("A quién le toca"),
      p("[Di a qué empresas aplica y a cuáles no.]"),
      h("Las fechas"),
      b("linea"),
      h("Qué hay que tener listo"),
      b("lista"),
      b("quantycs"),
      b("preguntas"),
    ].join(""),
  },
  {
    nombre: "Noticia",
    para: "Algo que pasó y por qué le importa a una planta o a una obra.",
    tipo: "noticia",
    cuerpo: [p("[Cuenta qué pasó, dónde y cuándo.]"), b("cifras"), h("Por qué importa"), p("[Di qué cambia para una empresa como la de quien lee.]"), h("Qué se puede hacer desde ya"), b("pasos"), b("quantycs"), b("preguntas")].join(""),
  },
  { nombre: "En blanco", para: "Empezar de cero.", tipo: "explicacion", cuerpo: "" },
];
