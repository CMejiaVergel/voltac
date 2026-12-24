/**
 * Fuente única de lo que Voltac ofrece. Todo el sitio público lee de aquí: el
 * inicio, `/servicios`, `/cotizar`, los datos estructurados y `llms.txt` (a mano).
 *
 * Cada solución entra por una pregunta que la empresa ya oye todos los días y se
 * responde con una frase que empieza por «Sepa». Quien visita la página no tiene
 * que saber qué es un gemelo digital: reconoce su pregunta.
 */

export interface Step {
  /** Cuánto toma. En el inicio va en letra grande. */
  time: string;
  description: string;
}

export interface Service {
  /** Ancla de `/servicios` y valor de `?servicio=` en `/cotizar`. */
  slug: string;
  /** Nombre de lo que se contrata. También es lo que recibe el panel con cada prospecto. */
  title: string;
  /** La pregunta completa. */
  question: string;
  /** La misma pregunta, para la lista y la guía. */
  shortQuestion: string;
  answer: string;
  description: string;
  /** Qué recibe quien la contrata. */
  includes: string[];
  /** Título de esa lista cuando no es «Qué incluye». */
  includesTitle?: string;
  /** Precio corto, para comparar de un vistazo. */
  price: string;
  /** Qué cubre ese precio. */
  priceDetail: string;
  /** Lo que ya se hizo y se puede contar. */
  proof?: string;
  /** Invitación aparte, para quien no es una empresa. */
  invitation?: string;
  audience: string;
  /** Cómo se empieza, cuando no es igual al camino general. */
  steps?: Step[];
  /** Texto del botón de interés. */
  action: string;
  /** Anclas de la página anterior: todavía hay enlaces que llegan con ellas. */
  formerly?: string[];
}

/** El camino general, de la primera charla a la decisión. */
export const PROCESS_STEPS: Step[] = [
  {
    time: "30 minutos",
    description: "Nos cuenta cómo trabaja, ve algo parecido funcionando y sale con un precio y una fecha.",
  },
  {
    time: "Dos semanas",
    description: "Lo dejamos andando en una bodega, una obra o un área de la planta.",
  },
  {
    time: "30 días",
    description: "Su gente lo usa y nosotros lo ajustamos con ella. Usted solo ha pagado la implementación.",
  },
  {
    time: "Usted decide",
    description: "Si le sirvió, empieza la mensualidad. Si no, no la paga y se lleva sus datos.",
  },
];

export const SERVICES: Service[] = [
  {
    slug: "herramientas-y-equipos",
    title: "Herramientas y equipos",
    question: "¿Quién tiene la herramienta?",
    shortQuestion: "¿Quién tiene la herramienta?",
    answer: "Sepa qué tiene, dónde está y quién lo tiene.",
    description:
      "Cada herramienta lleva una placa. Quien la recibe la lee con el celular, firma y toma una foto. Cuando alguien pregunte, la respuesta ya está escrita.",
    includes: [
      "Una placa con código para cada herramienta, equipo o andamio",
      "Entrega y devolución con firma y foto, desde el celular",
      "En qué bodega u obra está cada cosa y quién responde por ella",
      "Aviso de lo que se vence: certificados, calibraciones y revisiones",
      "El historial de cada herramienta, desde que entró hasta hoy",
      "Todos los usuarios que necesite, sin cobro por persona",
    ],
    price: "Desde $890.000 al mes",
    priceDetail:
      "Sin límite de usuarios y con el mantenimiento incluido. La implementación va desde $5.000.000 e incluye las placas, el cargue del inventario, la capacitación y el acompañamiento.",
    audience: "Contratistas, metalmecánicas y constructoras",
    action: "Me interesa",
    formerly: ["operaciones-y-cumplimiento"],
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
    price: "Desde $1.500.000 la sesión",
    priceDetail: "Cada sesión dura cuatro horas.",
    invitation: "¿Representa a una cámara de comercio o a un gremio? Hagamos una sesión gratuita para sus empresas.",
    audience: "Equipos que entregan informes cada semana o cada mes",
    steps: [
      {
        time: "30 minutos",
        description: "Nos muestra el informe que más tiempo le quita y sale con un precio y una fecha.",
      },
      { time: "Cuatro horas", description: "Su equipo lo arma con nosotros, con el formato y el logo de su empresa." },
      { time: "Ese mismo día", description: "Cada persona sale con su primer informe hecho." },
      { time: "Usted decide", description: "Si quiere seguir con otro informe o con otra área, ponemos la fecha." },
    ],
    action: "Me interesa",
    formerly: ["diagnostico-consultoria-formacion"],
  },
  {
    slug: "planta-en-una-pantalla",
    title: "La planta en una pantalla",
    question: "¿Qué válvula es esta y cuándo se revisó?",
    shortQuestion: "¿Qué válvula es esta?",
    answer: "Sepa qué hay en su planta sin salir a buscarlo.",
    description:
      "Pasamos sus planos a un mapa de la planta. Usted toca un equipo y ve su ficha, su plano y su historial. A eso le llaman gemelo digital, y empieza con los planos que ya tiene.",
    includes: [
      "Un mapa de su planta que se puede tocar",
      "La ficha de cada equipo: qué es, de qué medida y en qué plano está",
      "El historial de revisiones y cambios",
      "La lista completa de equipos y líneas",
      "Todo desde el computador o el celular",
    ],
    price: "Según sus planos",
    priceDetail: "El precio sale después de ver sus planos.",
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
    action: "Me interesa",
  },
  {
    slug: "avance-de-obras",
    title: "Avance de obras",
    question: "¿Cómo va la obra?",
    shortQuestion: "¿Cómo va la obra?",
    answer: "Sepa cómo va la obra antes de que el cliente pregunte.",
    description:
      "Cada frente sube su avance y sus fotos. Su cliente entra y lo ve, sin llamar ni citar a nadie. El informe de la semana sale listo para enviar.",
    includes: [
      "Avance, cronograma y costo de cada frente",
      "Fotos desde la obra, con su fecha",
      "Una vista para su cliente",
      "El informe de la semana, listo para enviar",
    ],
    price: "Plan piloto",
    priceDetail: "Estamos en plan piloto. ¿Quiere probarlo gratis con sus datos?",
    audience: "Contratistas, constructoras y firmas de ingeniería",
    steps: [
      { time: "30 minutos", description: "Nos cuenta de una obra que esté andando y ve cómo quedaría en la pantalla." },
      { time: "Dos semanas", description: "Cargamos esa obra con sus datos. Probarlo no le cuesta." },
      { time: "30 días", description: "Su gente sube el avance, su cliente lo mira y nosotros lo ajustamos." },
      { time: "Usted decide", description: "Si le sirvió, hablamos de precio. Si no, se lleva sus datos." },
    ],
    action: "Quiero probarlo",
  },
  {
    slug: "programas-a-la-medida",
    title: "Programas a la medida",
    question: "¿Y si lo nuestro es distinto?",
    shortQuestion: "¿Y si lo nuestro es distinto?",
    answer: "Sepa si le sirve antes de pagarlo todo.",
    description:
      "Escogemos un solo proceso de su empresa y en dos semanas tiene en la mano una primera versión. La usa treinta días con su gente y ahí decide.",
    includes: [
      "La contabilidad de varios clientes",
      "La contratación y la seguridad social",
      "Las cotizaciones y sus clientes, en un solo sitio",
    ],
    includesTitle: "Ejemplos",
    price: "Desde $8.000.000",
    priceDetail: "El precio y la fecha salen de la primera conversación.",
    proof:
      "Prototipos que ya hicimos: entrenamiento en realidad virtual, simulación de patios de contenedores y tiempos de cirugía para clínicas.",
    audience: "Cualquier empresa con una forma propia de trabajar",
    steps: [
      PROCESS_STEPS[0],
      { time: "Dos semanas", description: "Tiene en la mano una primera versión, de un solo proceso." },
      { time: "30 días", description: "La usa con su gente y nosotros la vamos ajustando." },
      { time: "Usted decide", description: "Si le sirve, seguimos con lo que falta. Si no, ahí termina." },
    ],
    action: "Me interesa",
    formerly: [
      "programas-y-aplicaciones-a-la-medida",
      "automatizacion-trabajo-repetitivo",
      "informacion-ordenada-para-decidir",
      "atencion-automatica-clientes",
      "presencia-digital-y-clientes",
    ],
  },
];

export function serviceBySlug(slug?: string | null): Service | undefined {
  return slug ? SERVICES.find((s) => s.slug === slug || s.formerly?.includes(slug)) : undefined;
}

/** El programa de herramientas ya tiene nombre propio. */
export const TOOLS_PRODUCT = "Quantycs Tools, de Voltac";

/** Lo que se le promete a todo cliente sobre su información. */
export const PROMISES = [
  "Firmamos confidencialidad antes de ver el primer plano.",
  "Cada empresa tiene su propia base de datos, separada de las demás.",
  "Si lo prefiere, lo instalamos en su servidor.",
];

/** La última pregunta del recorrido y la primera del formulario. */
export const OPENING_QUESTION = "¿Qué es lo que más le toca preguntar en el día?";
export const MAIN_ACTION = "Véalo funcionando";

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
    term: "Placa",
    definition: "La etiqueta con código que lleva cada herramienta. Se lee con la cámara del celular.",
  },
  {
    term: "Implementación",
    definition: "Lo que se hace una sola vez para dejarlo andando: placas, cargue del inventario, capacitación y acompañamiento.",
  },
  {
    term: "Mensualidad",
    definition: "Lo que se paga cada mes por usar el programa. Incluye el mantenimiento.",
  },
  {
    term: "Gemelo digital",
    definition: "La planta en una pantalla. Se toca un equipo y aparece su ficha, su plano y su historial.",
  },
  {
    term: "Plan piloto",
    definition: "Una prueba con sus propios datos, antes de decidir si se contrata.",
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
  cities: "Cartagena, Sincelejo, Barranquilla y Medellín",
  /** Enlace directo a WhatsApp con el mensaje ya escrito. */
  whatsapp:
    "https://wa.me/573052461088?text=" + encodeURIComponent("Hola, quiero verlo funcionando. ¿Cuándo podemos hablar 30 minutos?"),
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
    q: "¿Cuánto cuesta?",
    a: "Herramientas y equipos va desde $890.000 al mes, más una implementación desde $5.000.000. El taller de informes, desde $1.500.000 la sesión. Los programas a la medida, desde $8.000.000. La planta se cotiza después de ver los planos, y el avance de obras está en plan piloto y se puede probar gratis. Son precios antes de IVA.",
  },
  {
    q: "¿En cuánto tiempo lo veo funcionando?",
    a: "En la primera conversación, de 30 minutos, ya ve algo parecido funcionando. En dos semanas lo tiene andando en una bodega, una obra o un área de la planta.",
  },
  {
    q: "¿Y si no me sirve?",
    a: "Su gente lo usa 30 días y hasta ahí usted solo ha pagado la implementación. Si no le sirvió, no paga la mensualidad y se lleva sus datos.",
  },
  {
    q: "¿Qué pasa con mi información?",
    a: "Firmamos confidencialidad antes de ver el primer plano. Cada empresa tiene su propia base de datos, separada de las demás. Si lo prefiere, lo instalamos en su servidor.",
  },
  {
    q: "¿Mi gente tiene que saber de tecnología?",
    a: "No. En la bodega se usa con el celular: se lee la placa, se firma y se toma una foto. La capacitación está incluida en la implementación.",
  },
  {
    q: "¿Se conecta con los programas que ya tengo?",
    a: "Depende del programa. Cuéntenos cuál usa y en la primera conversación le decimos si se puede y cómo.",
  },
  {
    q: "¿Trabajan con empresas fuera de Cartagena?",
    a: "Sí. Estamos en Cartagena y trabajamos con empresas de todo el país. Las conversaciones también se hacen a distancia.",
  },
  {
    q: "¿La primera conversación tiene costo?",
    a: "No. Son 30 minutos, sin costo y sin compromiso.",
  },
];

/** Fecha de última revisión de los documentos legales. */
export const LEGAL_UPDATED = "3 de agosto de 2026";
