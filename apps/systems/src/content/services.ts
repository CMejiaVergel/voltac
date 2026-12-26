/**
 * Fuente única de lo que Voltac ofrece. Todo el sitio público lee de aquí: el
 * inicio, `/servicios`, `/cotizar`, los datos estructurados y `llms.txt` (a mano).
 *
 * Voltac tiene un programa, Quantycs, con cuatro módulos, y además construye
 * programas a la medida. Cada cosa entra por una pregunta que la empresa ya oye
 * todos los días y dice, sin rodeos, qué hace y cómo funciona.
 *
 * No hay precios: dependen de los módulos y del tamaño de la operación, y se
 * dicen en la primera conversación.
 */

export interface Step {
  /** Cuánto toma. En el inicio va en letra grande. */
  time: string;
  description: string;
}

/** Un paso de «Cómo funciona»: el verbo y lo que pasa. */
export interface How {
  verb: string;
  text: string;
}

export interface Service {
  /** Ancla de `/servicios` y valor de `?servicio=` en `/cotizar`. */
  slug: string;
  /** Módulo de Quantycs. Sin él, es un programa a la medida o un taller. */
  product?: string;
  /** Qué es, en español y sin nombre propio. También es lo que recibe el panel con cada prospecto. */
  title: string;
  /** La pregunta completa. */
  question: string;
  /** La misma pregunta, para la lista y la guía. */
  shortQuestion: string;
  answer: string;
  description: string;
  /** Cómo funciona, en tres pasos. En el inicio van a la par con la pantalla. */
  how?: How[];
  /** Qué recibe quien la contrata. */
  includes: string[];
  /** Título de esa lista cuando no es «Qué incluye». */
  includesTitle?: string;
  /** Lo que ya se hizo y se puede contar. */
  proof?: string;
  /** Invitación aparte, para quien no es una empresa. */
  invitation?: string;
  audience: string;
  /** Cómo se empieza, cuando no es igual al camino general. */
  steps?: Step[];
  /** Anclas de la página anterior: todavía hay enlaces que llegan con ellas. */
  formerly?: string[];
}

/** El nombre del programa. Los módulos llevan el suyo en inglés: «Quantycs Tools». */
export const PRODUCT = "Quantycs";

/** La frase de la portada, por renglones: lo que va en `clave` se ilumina con su módulo. */
export const HEADLINE: { texto: string; clave?: string }[] = [
  { texto: "Controle sus" },
  { texto: "herramientas,", clave: "herramientas" },
  { texto: "su mantenimiento,", clave: "mantenimiento" },
  { texto: "su planta", clave: "planta" },
  { texto: "y sus proyectos", clave: "obras" },
  { texto: "desde una sola pantalla." },
];

export const TAGLINE =
  "Quantycs es el software de Voltac para bodegas, talleres, plantas y obras.";

/** El camino general, de la primera charla a la decisión. */
export const PROCESS_STEPS: Step[] = [
  {
    time: "30 minutos",
    description: "Nos cuenta cómo trabaja y vemos qué módulo le sirve. Ahí mismo le decimos cuánto cuesta.",
  },
  {
    time: "Dos semanas",
    description: "Lo dejamos andando en una bodega, una obra o un área de la planta.",
  },
  {
    time: "30 días",
    description: "Su gente lo usa y nosotros lo ajustamos con ella.",
  },
  {
    time: "Usted decide",
    description: "Si le sirvió, sigue. Si no, se lleva sus datos.",
  },
];

export const SERVICES: Service[] = [
  {
    slug: "herramientas-y-equipos",
    product: "Tools",
    title: "Control de herramientas y equipos",
    question: "¿Quién tiene la herramienta?",
    shortQuestion: "¿Quién tiene la herramienta?",
    answer: "Sepa qué tiene, dónde está y quién lo tiene.",
    description:
      "Cada herramienta lleva una placa. Quien la recibe la lee con el celular, firma y toma una foto. Cuando alguien pregunte, la respuesta ya está escrita.",
    how: [
      { verb: "Se registra", text: "Cada herramienta queda con una placa y un código." },
      { verb: "Se entrega", text: "Quien la recibe lee la placa con el celular y firma." },
      { verb: "Se sabe", text: "En la oficina se ve quién la tiene, dónde está y cuándo la devuelve." },
    ],
    includes: [
      "Una placa con código para cada herramienta, equipo o andamio",
      "Entrega y devolución con firma y foto, desde el celular",
      "En qué bodega u obra está cada cosa y quién responde por ella",
      "Aviso de lo que se vence: certificados, calibraciones y revisiones",
      "El historial de cada herramienta, desde que entró hasta hoy",
      "Todos los usuarios que necesite",
    ],
    audience: "Contratistas, metalmecánicas y constructoras",
    formerly: ["operaciones-y-cumplimiento"],
  },
  {
    slug: "mantenimiento-de-equipos",
    product: "Maintenance",
    title: "Mantenimiento de equipos",
    question: "¿Cuándo se revisó este motor?",
    shortQuestion: "¿Cuándo se revisó este motor?",
    answer: "Sepa qué toca revisar y cómo quedó.",
    description:
      "Cada equipo tiene su plan. El técnico recibe la orden en el celular, sigue la lista, anota las medidas y firma, aunque no haya señal. Todo queda en la historia del equipo.",
    how: [
      { verb: "Se programa", text: "Cada equipo tiene su plan: qué se revisa y cada cuánto." },
      { verb: "Se revisa", text: "El técnico sigue la lista en el celular, anota la medida y firma, también sin señal." },
      { verb: "Se sabe", text: "Si una medida se sale de su rango, queda marcada. La próxima revisión se programa sola." },
    ],
    includes: [
      "El plan de cada equipo: qué se revisa, cada cuánto y quién lo hace",
      "Las órdenes de trabajo en el celular, con lista y firma, también sin señal",
      "Aviso cuando una medida se sale de su rango",
      "Los repuestos que se usaron en cada orden",
      "La historia completa de cada equipo",
      "Por qué fallan los equipos y cuáles fallan seguido",
    ],
    audience: "Plantas, talleres y empresas con equipos que no pueden parar",
  },
  {
    slug: "planta-en-una-pantalla",
    product: "Digital Twins",
    title: "Su planta en un mapa",
    question: "¿Qué válvula es esta y cuándo se revisó?",
    shortQuestion: "¿Qué válvula es esta?",
    answer: "Sepa qué hay en su planta sin salir a buscarlo.",
    description:
      "Pasamos sus planos a un mapa de la planta. Usted toca un equipo y ve su ficha, su plano y su historial. A eso le llaman gemelo digital, y empieza con los planos que ya tiene.",
    how: [
      { verb: "Se dibuja", text: "Pasamos sus planos a un mapa, con cada equipo y cada tubería." },
      { verb: "Se toca", text: "Cada equipo abre su ficha, su plano y lo que le han hecho." },
      { verb: "Se encuentra", text: "En campo, el código pegado al equipo abre la misma ficha en el celular." },
    ],
    includes: [
      "Un mapa de su planta que se puede tocar",
      "La ficha de cada equipo: qué es, de qué medida y en qué plano está",
      "El historial de revisiones y cambios",
      "La lista completa de equipos y líneas",
      "Un código en cada equipo, para abrir su ficha desde el celular",
    ],
    proof: "Ya lo hicimos con una estación de 336 equipos y 442 líneas.",
    audience: "Plantas de proceso, estaciones y tratamiento de agua",
    steps: [
      {
        time: "30 minutos",
        description: "Nos cuenta cómo trabaja y ve una planta parecida en la pantalla. El precio sale después de ver sus planos.",
      },
      { time: "Dos semanas", description: "Le dejamos andando un área de la planta." },
      PROCESS_STEPS[2],
      PROCESS_STEPS[3],
    ],
  },
  {
    slug: "avance-de-obras",
    product: "Projects",
    title: "Avance de obras y proyectos",
    question: "¿Cómo va la obra?",
    shortQuestion: "¿Cómo va la obra?",
    answer: "Sepa cómo va la obra antes de que el cliente pregunte.",
    description:
      "Cada frente reporta su avance y sus fotos desde el celular. El programa lo compara con el cronograma y dice cuántos días va atrasada la obra y por qué.",
    how: [
      { verb: "Se planea", text: "Qué va, cuándo y quién responde." },
      { verb: "Se reporta", text: "Cada frente marca su avance y sube sus fotos desde el celular." },
      { verb: "Se compara", text: "Cuántos días va atrasada la obra y por qué. Su cliente recibe un reporte sin costos." },
    ],
    includes: [
      "Cronograma, responsables y costos de la obra",
      "El avance de cada frente, reportado desde el celular y con fotos",
      "Cuántos días va atrasada, por qué y cuándo terminaría a este ritmo",
      "La bitácora de la obra, día por día",
      "Un reporte para su cliente, sin los costos",
    ],
    audience: "Contratistas, constructoras y firmas de ingeniería",
    steps: [
      { time: "30 minutos", description: "Nos cuenta de una obra que esté andando y ve cómo quedaría en la pantalla." },
      { time: "Dos semanas", description: "Cargamos esa obra con sus datos y su cronograma." },
      { time: "30 días", description: "Su gente reporta el avance y nosotros lo ajustamos con ella." },
      PROCESS_STEPS[3],
    ],
  },
  {
    slug: "programas-a-la-medida",
    title: "Programas a la medida",
    question: "¿Y si lo nuestro es distinto?",
    shortQuestion: "¿Y si lo nuestro es distinto?",
    answer: "Le construimos un programa para eso.",
    description:
      "Escogemos un solo proceso de su empresa y en dos semanas tiene en la mano una primera versión. La usa treinta días con su gente y ahí decide.",
    how: [
      { verb: "Se escoge", text: "Un solo proceso, el que más tiempo le quita." },
      { verb: "Se construye", text: "En dos semanas tiene en la mano una primera versión." },
      { verb: "Se decide", text: "La usa treinta días con su gente y ahí decide si seguimos." },
    ],
    includes: [
      "La contabilidad de varios clientes",
      "La contratación y la seguridad social",
      "Las cotizaciones y sus clientes, en un solo sitio",
    ],
    includesTitle: "Ejemplos",
    proof:
      "Prototipos que ya hicimos: entrenamiento en realidad virtual, simulación de patios de contenedores y tiempos de cirugía para clínicas.",
    audience: "Cualquier empresa con una forma propia de trabajar",
    steps: [
      { time: "30 minutos", description: "Nos cuenta cómo trabaja y sale con un precio y una fecha." },
      { time: "Dos semanas", description: "Tiene en la mano una primera versión, de un solo proceso." },
      { time: "30 días", description: "La usa con su gente y nosotros la vamos ajustando." },
      { time: "Usted decide", description: "Si le sirve, seguimos con lo que falta. Si no, ahí termina." },
    ],
    formerly: [
      "programas-y-aplicaciones-a-la-medida",
      "automatizacion-trabajo-repetitivo",
      "informacion-ordenada-para-decidir",
      "atencion-automatica-clientes",
      "presencia-digital-y-clientes",
    ],
  },
  {
    slug: "taller-de-informes",
    title: "Taller de informes",
    question: "¿Ya está el informe?",
    shortQuestion: "¿Ya está el informe?",
    answer: "Sepa sacar el informe sin perder la tarde.",
    description:
      "En cuatro horas, su equipo aprende a hacer sus informes con Claude, ChatGPT o Gemini. Trabajamos con el formato y el logo de su empresa, y cada persona sale con el primero hecho. También aprende qué información no se debe subir.",
    includes: [
      "Cuatro horas de práctica con un informe que su equipo ya hace",
      "El formato y el logo de su empresa",
      "Claude, ChatGPT o Gemini, el que ustedes prefieran",
      "Qué información se puede subir y cuál no",
      "Cada persona sale con su primer informe hecho",
    ],
    invitation: "¿Representa a una cámara de comercio o a un gremio? Hagamos una sesión gratuita para sus empresas.",
    audience: "Equipos que entregan informes cada semana o cada mes",
    steps: [
      { time: "30 minutos", description: "Nos muestra el informe que más tiempo le quita y sale con un precio y una fecha." },
      { time: "Cuatro horas", description: "Su equipo lo arma con nosotros, con el formato y el logo de su empresa." },
      { time: "Ese mismo día", description: "Cada persona sale con su primer informe hecho." },
      { time: "Usted decide", description: "Si quiere seguir con otro informe o con otra área, ponemos la fecha." },
    ],
    formerly: ["diagnostico-consultoria-formacion"],
  },
];

/** El nombre con el que se presenta: «Quantycs Tools», o lo que es si no tiene módulo. */
export const serviceName = (s: Service): string => (s.product ? `${PRODUCT} ${s.product}` : s.title);

export function serviceBySlug(slug?: string | null): Service | undefined {
  return slug ? SERVICES.find((s) => s.slug === slug || s.formerly?.includes(slug)) : undefined;
}

/** Lo que se le promete a todo cliente sobre su información. */
export const PROMISES = [
  "Firmamos confidencialidad antes de ver el primer plano.",
  "Cada empresa tiene su propia base de datos, separada de las demás.",
  "Si lo prefiere, lo\u00a0instalamos en su\u00a0servidor.",
];

/** La última pregunta del recorrido y la primera del formulario. */
export const OPENING_QUESTION = "¿Qué es lo que más le toca preguntar en el día?";
/** Lo que dice el botón que lleva a la conversación. Solo aparece al final, cuando ya se entendió. */
export const MAIN_ACTION = "Cuéntenos de su empresa";

/**
 * Rangos de inversión del formulario de contacto.
 *
 * En pesos colombianos: la conversación comercial ocurre en pesos y pedirle al
 * cliente que traduzca su presupuesto a dólares le añade un cálculo mental antes
 * de contestar una pregunta que ya le incomoda.
 *
 * El `value` es lo que se guarda en `quotes.budget` y viaja al asistente de
 * WhatsApp; el `label` es solo presentación. Se separan porque el valor
 * almacenado es lo que permite filtrar y reportar por tramo, y no debería
 * cambiar cada vez que se reescriba el texto de la opción.
 *
 * Los tramos no son parejos a propósito: por debajo de tres millones el alcance
 * posible es muy distinto, y por encima de diez la cifra deja de ser un rango y
 * pasa a ser una conversación.
 */
export interface BudgetRange {
  value: string;
  label: string;
}

export const BUDGET_RANGES: BudgetRange[] = [
  { value: "1-3M", label: "$1 a $3 millones COP" },
  { value: "3-6M", label: "$3 a $6 millones COP" },
  { value: "6-10M", label: "$6 a $10 millones COP" },
  { value: "10M+", label: "Más de $10 millones COP" },
  { value: "por-definir", label: "Todavía no lo tengo definido" },
];

/**
 * Texto legible de un presupuesto guardado.
 *
 * Devuelve el valor crudo cuando no lo reconoce, que es lo que pasa con los
 * leads anteriores al cambio a pesos (`1k-5k`, `50k+`…). Traducirlos sería
 * mentir sobre lo que esa persona marcó: eligió un rango en dólares y el
 * histórico debe seguir diciendo eso.
 */
export function budgetLabel(value?: string | null): string {
  if (!value) return "";
  return BUDGET_RANGES.find((r) => r.value === value)?.label ?? value;
}

/** Glosario rápido: solo palabras que aparecen en esta página. */
export const GLOSSARY = [
  {
    term: "Quantycs",
    definition: "El software de Voltac. Tiene cuatro módulos y se puede empezar con uno solo.",
  },
  {
    term: "Módulo",
    definition: "Una parte del programa que resuelve una cosa: herramientas, mantenimiento, planta o proyectos.",
  },
  {
    term: "Placa",
    definition: "La etiqueta con código que lleva cada herramienta. Se lee con la cámara del celular.",
  },
  {
    term: "Orden de trabajo",
    definition: "Lo que recibe el técnico: qué equipo revisar, qué mirar y qué medir.",
  },
  {
    term: "Gemelo digital",
    definition: "La planta en una pantalla. Se toca un equipo y aparece su ficha, su plano y su historial.",
  },
  {
    term: "Prototipo",
    definition: "Una primera versión que ya se puede usar, aunque todavía le falten partes.",
  },
];

/** Datos de contacto usados en los botones y en los datos estructurados. */
export const CONTACT = {
  legalName: "Voltac Systems S.A.S.",
  nit: "901.734.603",
  email: "sales@voltac.com.co",
  devEmail: "dev@voltac.com.co",
  privacyEmail: "sales@voltac.com.co",
  phone: "+57 305 246 1088",
  phoneHref: "+573052461088",
  site: "https://voltac.com.co",
  address: "Urbanización Britania, Cartagena de Indias, Bolívar",
  /** Enlace directo a WhatsApp con el mensaje ya escrito. */
  whatsapp:
    "https://wa.me/573052461088?text=" + encodeURIComponent("Hola, vi la página de Voltac y quiero contarles de mi empresa. ¿Cuándo podemos hablar 30 minutos?"),
  mapsLink:
    "https://www.google.com/maps/search/?api=1&query=Urbanizaci%C3%B3n+Britania%2C+Cartagena+de+Indias%2C+Bol%C3%ADvar%2C+Colombia",
};

/** Páginas legales enlazadas desde el pie de página. */
export const LEGAL_LINKS = [
  { label: "Política de Privacidad (Ley 1581 de 2012)", href: "/politica-de-privacidad" },
  { label: "Términos y Condiciones", href: "/terminos-y-condiciones" },
];

/**
 * Preguntas frecuentes.
 *
 * Existen por dos razones a la vez: le ahorran una conversación al visitante y
 * son el formato que los buscadores generativos (ChatGPT, Gemini, Perplexity)
 * citan textualmente cuando alguien pregunta por un proveedor. Se publican
 * como FAQPage en datos estructurados, y por eso el texto visible y el del
 * marcado tienen que ser el mismo: inventar respuestas que no están en la
 * página es motivo de penalización.
 */
export const FAQ = [
  {
    q: "¿Qué es Quantycs?",
    a: "Es el software de Voltac para bodegas, talleres, plantas y obras. Tiene cuatro módulos: Quantycs Tools, para herramientas y equipos; Quantycs Maintenance, para el mantenimiento; Quantycs Digital Twins, para ver la planta en un mapa; y Quantycs Projects, para el avance de obras y proyectos.",
  },
  {
    q: "¿Tengo que contratar los cuatro módulos?",
    a: "No. Puede empezar con uno y sumar los demás cuando los necesite.",
  },
  {
    q: "¿Cuánto cuesta?",
    a: "Depende de los módulos y del tamaño de su operación. Se lo decimos en la primera conversación, que dura 30 minutos y no tiene costo.",
  },
  {
    q: "¿En cuánto tiempo queda andando?",
    a: "En dos semanas lo dejamos andando en una bodega, una obra o un área de la planta. Durante 30 días su gente lo usa y nosotros lo ajustamos con ella.",
  },
  {
    q: "¿Qué pasa con mi información?",
    a: "Firmamos confidencialidad antes de ver el primer plano. Cada empresa tiene su propia base de datos, separada de las demás. Si lo prefiere, lo instalamos en su servidor.",
  },
  {
    q: "¿Mi gente tiene que saber de tecnología?",
    a: "No. En campo se usa con el celular: se lee la placa, se marca la lista y se firma. La capacitación está incluida.",
  },
  {
    q: "¿Funciona sin señal?",
    a: "Sí. Lo que se marca en campo queda guardado en el celular y se envía cuando vuelve la señal.",
  },
  {
    q: "¿Se conecta con los programas que ya tengo?",
    a: "Depende del programa. Cuéntenos cuál usa y en la primera conversación le decimos si se puede y cómo.",
  },
  {
    q: "¿Y si lo que necesito no está en Quantycs?",
    a: "Le construimos un programa a la medida. Empezamos por un solo proceso y en dos semanas tiene una primera versión.",
  },
];

/** Fecha de última revisión de los documentos legales. */
export const LEGAL_UPDATED = "3 de agosto de 2026";
