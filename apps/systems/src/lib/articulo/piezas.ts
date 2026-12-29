import { CALDERA, CARBONO, CORRIENTES, ETAPAS, FORMAS, MODIFICA, PLANO, PLANTAS, PREGUNTAS_MANTENIMIENTO, PRIMERA, RESPUESTAS_MANTENIMIENTO, SIGUIENTES, TALLER, UMBRALES, type Punto } from "./datos";
import { escapar as e } from "./texto";

/** Las piezas interactivas que se le pueden poner a un artículo desde el panel. */
export interface Pieza {
  nombre: string;
  /** Qué hace, para escogerla. */
  para: string;
  /** El título con el que sale si no se le pone otro. */
  titulo: string;
  /** Lo mismo que cuenta la pieza, en HTML sencillo. */
  alterno: string;
}

const lista = (puntos: Punto[]) => `<ul>${puntos.map((p) => `<li><strong>${e(p.nombre)}.</strong> ${e(p.texto)}</li>`).join("")}</ul>`;
const letras = (tabla: Record<string, string>) => Object.entries(tabla).map(([l, d]) => `${l}: ${e(d.toLowerCase())}`).join(", ");
const planta = (clave: string) => PLANTAS.find((p) => p.clave === clave)!.nombre.toLowerCase();
const miles = (n: number) => n.toLocaleString("es-CO");

export const PIEZAS = {
  caldera: {
    nombre: "Caldera en 3D",
    para: "Se gira, se abre y se toca cada parte.",
    titulo: "Una caldera por dentro",
    alterno: `<p>Partes de una caldera pirotubular de tres pasos:</p>${lista(CALDERA)}`,
  },
  "tipos-caldera": {
    nombre: "Pirotubular y acuotubular",
    para: "Las dos clases de caldera, una al lado de la otra.",
    titulo: "La diferencia está en qué va dentro del tubo",
    alterno: "<ul><li><strong>Pirotubular.</strong> Los gases calientes van por dentro de los tubos y el agua los rodea.</li><li><strong>Acuotubular.</strong> El agua va por dentro de los tubos y los gases calientes los rodean.</li></ul>",
  },
  plano: {
    nombre: "P&ID que se explica solo",
    para: "Un plano pequeño: se toca cada símbolo y dice qué es.",
    titulo: "Toque cualquier símbolo",
    alterno: `<p>Los símbolos de un P&amp;ID sencillo:</p><ul>${PLANO.map((p) => `<li><strong>${e(p.nombre)}</strong> (${e(p.sena.toLowerCase())}). ${e(p.texto)}</li>`).join("")}</ul>`,
  },
  etiqueta: {
    nombre: "Traductor de etiquetas",
    para: "Se escribe PIT-204 y dice qué significa cada letra.",
    titulo: "¿Qué dice esa etiqueta?",
    alterno: `<p>La primera letra dice qué se mide: ${letras(PRIMERA)}.</p><p>A veces la sigue un modificador: ${letras(MODIFICA)}.</p><p>Las demás dicen qué hace el instrumento: ${letras(SIGUIENTES)}.</p><p>Por ejemplo, PIT-204 mide presión, la indica y la transmite; el 204 es el número que lo distingue.</p>`,
  },
  parque: {
    nombre: "Parque industrial en 3D",
    para: "Cinco plantas que se pasan lo que les sobra.",
    titulo: "Un parque donde casi nada se bota",
    alterno: `<p>Ejemplo inventado de cinco plantas vecinas:</p><ul>${CORRIENTES.map((c) => `<li><strong>${e(c.nombre)}</strong>, de la ${e(planta(c.de).replace(/^tratamiento/, "planta de tratamiento"))} a la ${e(planta(c.a).replace(/^tratamiento/, "planta de tratamiento"))}. ${e(c.texto)}</li>`).join("")}</ul>`,
  },
  falla: {
    nombre: "Curva de falla",
    para: "Muestra si alcanza a ver el daño según cada cuánto revisa.",
    titulo: "¿Alcanza a verlo antes de que se pare?",
    alterno: `<p>Un equipo casi nunca falla de un momento a otro. Entre la primera señal y la parada pasa un tiempo, que se llama intervalo P-F:</p>${lista(ETAPAS).replace("<ul>", "<ol>").replace("</ul>", "</ol>")}<p>Si la señal aparece 60 días antes de la parada y usted revisa cada 90, puede que no la vea nunca. La regla práctica es revisar al menos dos veces dentro de ese intervalo: aquí, cada 30 días.</p>`,
  },
  "elegir-mantenimiento": {
    nombre: "Qué mantenimiento le toca",
    para: "Tres preguntas y dice cuál le conviene al equipo.",
    titulo: "Piense en un equipo y responda",
    alterno: `<ol>${PREGUNTAS_MANTENIMIENTO.map((p) => `<li>${e(p)}</li>`).join("")}</ol><ul><li>Si no pasa nada grave cuando falla: <strong>correctivo</strong>. ${e(RESPUESTAS_MANTENIMIENTO.correctivo.texto)}</li><li>Si es grave y avisa antes: <strong>predictivo</strong>. ${e(RESPUESTAS_MANTENIMIENTO.predictivo.texto)}</li><li>Si es grave, no avisa y se gasta parejo: <strong>preventivo</strong>. ${e(RESPUESTAS_MANTENIMIENTO.preventivo.texto)}</li><li>Si es grave, no avisa y falla en cualquier momento: <strong>prueba y respaldo</strong>. ${e(RESPUESTAS_MANTENIMIENTO.prueba.texto)}</li></ul>`,
  },
  "cuenta-herramientas": {
    nombre: "Cuánto cuesta no saber dónde están",
    para: "El lector pone sus números y ve el costo del año.",
    titulo: "Haga la cuenta con sus números",
    alterno: "<p>La cuenta tiene dos partes. Lo que repone: cuántas herramientas tiene, por lo que vale una en promedio, por el porcentaje que se pierde en el año. Y el tiempo que se va buscando: cuántas personas buscan, por los minutos de cada día, por lo que cuesta una hora de trabajo, por los días trabajados.</p>",
  },
  "curva-s": {
    nombre: "Curva S que se mueve",
    para: "Se mueve el avance y dice los días de atraso.",
    titulo: "Mueva el avance de la obra",
    alterno: "<p>Ejemplo inventado: una obra de 20 semanas. En la semana 10 debía ir en el 50 % y va en el 38 %. Ese 38 % se tenía que cumplir cerca de la semana 9: la obra lleva alrededor de nueve días de atraso. Si sigue al mismo ritmo, termina unas tres semanas tarde.</p>",
  },
  "tres-formas": {
    nombre: "Modelo 3D, SCADA y gemelo digital",
    para: "El mismo motor visto de las tres formas.",
    titulo: "El mismo motor, de tres formas",
    alterno: `<ul>${FORMAS.map((f) => `<li><strong>${e(f.nombre)}.</strong> ${e(f.texto)} Responde: «${e(f.responde)}». ${e(f.falta)}</li>`).join("")}</ul>`,
  },
  carbono: {
    nombre: "De dónde sale la cifra de carbono",
    para: "Los cinco datos que le piden a la planta.",
    titulo: "De dónde sale la cifra",
    alterno: lista(CARBONO),
  },
  umbral: {
    nombre: "Cantidad y umbral",
    para: "Compara lo que guarda la planta con el límite de la norma.",
    titulo: "¿Cuánto guarda en su planta?",
    alterno: `<p>Cantidades desde las que una instalación queda clasificada, según el Anexo 3 del Decreto 1347 de 2021:</p><ul>${UMBRALES.map((u) => `<li>${e(u.nombre)}: ${miles(u.toneladas)} toneladas</li>`).join("")}</ul>`,
  },
  taller: {
    nombre: "Encuentre los riesgos",
    para: "Un taller en miniatura con seis cosas mal puestas.",
    titulo: "Hay seis riesgos en este taller. ¿Los ve?",
    alterno: `<p>Los seis riesgos del taller:</p>${lista(TALLER.filter((t) => t.mal))}`,
  },
} satisfies Record<string, Pieza>;
export type ClavePieza = keyof typeof PIEZAS;
export const piezaDe = (clave: string): Pieza | undefined => (PIEZAS as Record<string, Pieza>)[clave];
