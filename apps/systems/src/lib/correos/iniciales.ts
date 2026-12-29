import type { Correo } from "./tipos";

/** Con lo que arranca la sección. Después se cambian desde el panel; aquí no se vuelven a tocar. */
export const PLANTILLAS_INICIALES: { nombre: string; recurso: string | null; correo: Correo }[] = [
  {
    nombre: "Entrega de la tabla ISA 5.1",
    recurso: "isa-5-1",
    correo: {
      asunto: "Su tabla de símbolos ISA 5.1",
      previo: "394 símbolos con su nombre en español y en inglés, en PDF.",
      titular: "Aquí está su tabla de símbolos",
      tono: "sol",
      bloques: [
        { tipo: "texto", texto: "Hola {nombre}:\n\nLe adjuntamos la tabla que pidió. Son 23 páginas tamaño carta, para imprimir o tener a la mano: las letras de la norma, las etiquetas ya armadas y 394 símbolos de instrumentos, válvulas, líneas y equipos." },
        { tipo: "boton", texto: "Descargar el PDF", url: "/blog/que-es-un-pid" },
        { tipo: "linea" },
        { tipo: "titulo", texto: "¿Va a leer o a hacer un P&ID?" },
        { tipo: "texto", texto: "En el blog explicamos [cómo se lee un P&ID paso a paso](/blog/que-es-un-pid) y cómo mantenerlo al día cuando la planta cambia. Si tiene planos que ya no coinciden con lo que hay en campo, responda este correo y nos cuenta." },
      ],
    },
  },
  {
    nombre: "Artículo nuevo del blog",
    recurso: null,
    correo: {
      asunto: "",
      previo: "",
      titular: "Esto le puede servir en su planta",
      tono: "cielo",
      bloques: [{ tipo: "texto", texto: "Hola {nombre}:\n\nPublicamos algo nuevo en el blog." }, { tipo: "articulo" }, { tipo: "texto", texto: "¿Le quedó una pregunta? Responda este correo." }],
    },
  },
  {
    nombre: "Presentar un módulo",
    recurso: null,
    correo: {
      asunto: "",
      previo: "",
      titular: "Sepa quién tiene cada herramienta",
      tono: "naranja",
      bloques: [
        { tipo: "texto", texto: "Hola {nombre}:\n\nCuente aquí, en dos frases, el problema que esa persona vive en su empresa." },
        { tipo: "titulo", texto: "Cómo lo resuelve Quantycs" },
        { tipo: "texto", texto: "Explique qué hace el módulo y qué cambia en el día a día." },
        { tipo: "boton", texto: "Hablar 30 minutos", url: "/cotizar" },
      ],
    },
  },
  {
    nombre: "Resumen del mes",
    recurso: null,
    correo: {
      asunto: "Lo que publicamos este mes",
      previo: "",
      titular: "Lo que publicamos este mes",
      tono: "contable",
      bloques: [{ tipo: "texto", texto: "Hola {nombre}:\n\nEstos son los artículos que más se leyeron." }, { tipo: "articulo" }, { tipo: "articulo" }, { tipo: "articulo" }],
    },
  },
];
