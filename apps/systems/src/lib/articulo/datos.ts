/**
 * Lo que dicen las piezas interactivas.
 *
 * Está aparte de sus dibujos por una razón: la página entrega estos textos en el HTML, antes de
 * que cargue nada. Es lo que leen los buscadores, los asistentes de IA y quien no puede ver
 * el dibujo.
 */
export interface Punto {
  clave: string;
  nombre: string;
  texto: string;
}

export const CALDERA: Punto[] = [
  { clave: "quemador", nombre: "Quemador", texto: "Mezcla el combustible con aire y sostiene la llama. Si la mezcla queda mal, se gasta más y sale humo." },
  { clave: "hogar", nombre: "Hogar", texto: "Es el tubo grande donde arde la llama. Es la parte que más calor recibe." },
  { clave: "camara", nombre: "Cámara trasera", texto: "Aquí los gases dan la vuelta y entran a los tubos. Cada recorrido se llama paso; esta caldera tiene tres." },
  { clave: "tubos", nombre: "Tubos de humo", texto: "Por dentro van los gases calientes y por fuera, el agua. Por eso a esta caldera se le dice pirotubular." },
  { clave: "agua", nombre: "Agua y vapor", texto: "El agua cubre el hogar y los tubos. El vapor se junta arriba, en el espacio que queda libre." },
  { clave: "salida", nombre: "Válvula principal de vapor", texto: "Deja salir el vapor hacia la planta. También sirve para aislar la caldera cuando hay que trabajar en ella." },
  { clave: "seguridad", nombre: "Válvulas de seguridad", texto: "Se abren solas si la presión pasa del límite. Son la última defensa: no se tapan ni se ajustan por cuenta propia." },
  { clave: "manometro", nombre: "Manómetro", texto: "Muestra la presión. Si marca mal, todo lo demás se decide mal; por eso se calibra." },
  { clave: "nivel", nombre: "Visor y control de nivel", texto: "Muestran cuánta agua hay. Si baja demasiado, el control apaga el quemador antes de que los tubos queden secos." },
  { clave: "purga", nombre: "Válvula de purga", texto: "Saca del fondo los lodos que va dejando el agua." },
  { clave: "chimenea", nombre: "Chimenea", texto: "Saca los gases, ya más fríos. Si salen demasiado calientes, se está botando combustible." },
];

export const PLANO: (Punto & { sena: string })[] = [
  { clave: "tanque", nombre: "Tanque T-101", sena: "Un recipiente con tapas curvas", texto: "La letra dice qué es y el número lo distingue de los demás. El mismo código va pintado en el tanque de verdad." },
  { clave: "valvula", nombre: "Válvula manual", sena: "Dos triángulos que se tocan en la punta", texto: "Alguien la abre y la cierra a mano. Si los triángulos están rellenos, normalmente va cerrada." },
  { clave: "bomba", nombre: "Bomba P-101", sena: "Un círculo con una salida tangente", texto: "Empuja el líquido. En el plano casi siempre hay dos: la que trabaja y la de respaldo." },
  { clave: "linea", nombre: "Línea 3\"-AG-101", sena: "Una raya continua y gruesa", texto: "Es una tubería. El código dice el diámetro, qué lleva por dentro y qué número de línea es: aquí, tres pulgadas de agua." },
  { clave: "flujo", nombre: "Transmisor FT-101", sena: "Un círculo sin raya: está en campo", texto: "La F es de flujo y la T, de transmisor. Mide cuánto pasa por la tubería y manda el dato." },
  { clave: "senal", nombre: "Señal eléctrica", sena: "Una raya a trazos", texto: "Por aquí no pasa líquido, pasa información: el dato que va del transmisor al controlador y la orden que sale hacia la válvula." },
  { clave: "control", nombre: "Controlador FIC-101", sena: "Un círculo con una raya: está en el tablero", texto: "Compara el flujo que hay con el que debería haber y corrige. Las tres letras dicen flujo, indica y controla." },
  { clave: "control-valvula", nombre: "Válvula de control FV-101", sena: "Dos triángulos con un sombrero", texto: "Se mueve sola, según lo que le ordene el controlador. El sombrero es el actuador." },
  { clave: "presion", nombre: "Manómetro PI-102", sena: "Un círculo sin raya", texto: "P de presión, I de indica: solo muestra el dato en el sitio, no lo manda a ninguna parte." },
  { clave: "alivio", nombre: "Válvula de seguridad PSV-103", sena: "Una válvula en ángulo con un resorte", texto: "Se abre sola si la presión sube más de la cuenta. Junto a ella el plano dice a qué presión abre." },
];

/** Letras de la norma ANSI/ISA-5.1, las que más se ven. */
export const PRIMERA: Record<string, string> = {
  A: "Análisis",
  E: "Voltaje",
  F: "Flujo",
  H: "Accionado a mano",
  I: "Corriente",
  J: "Potencia",
  L: "Nivel",
  P: "Presión",
  S: "Velocidad",
  T: "Temperatura",
  V: "Vibración",
  W: "Peso",
  Z: "Posición",
};
export const MODIFICA: Record<string, string> = { D: "diferencial", S: "de seguridad", Q: "acumulado" };
export const SIGUIENTES: Record<string, string> = {
  A: "da alarma",
  C: "controla",
  E: "es el sensor",
  G: "se mira a través de un vidrio",
  H: "alto",
  I: "indica",
  L: "bajo",
  R: "registra",
  S: "abre o cierra un contacto",
  T: "transmite",
  V: "es una válvula",
  Y: "convierte o calcula",
};
export const ETIQUETAS = ["PIT-204", "TIC-101", "LSL-310", "PSV-103", "PDI-12"];

/** «PIT-204» → qué dice cada letra. */
export function leerEtiqueta(etiqueta: string): { letra: string; dice: string }[] | null {
  const letras = /^\s*([A-Z]{1,5})/i.exec(etiqueta)?.[1].toUpperCase();
  if (!letras || !PRIMERA[letras[0]]) return null;
  const sale = [{ letra: letras[0], dice: PRIMERA[letras[0]] }];
  let resto = letras.slice(1);
  // La segunda letra es un modificador cuando después todavía queda una función. La S solo lo es
  // en las válvulas de seguridad (PSV) y los discos de ruptura (PSE): en PSH es un interruptor.
  if (resto.length > 1 && MODIFICA[resto[0]] && (resto[0] !== "S" || /^[VE]/.test(resto[1]))) {
    sale.push({ letra: resto[0], dice: MODIFICA[resto[0]] });
    resto = resto.slice(1);
  }
  for (const l of resto) {
    if (!SIGUIENTES[l]) return null;
    sale.push({ letra: l, dice: SIGUIENTES[l] });
  }
  return sale;
}

/** Un parque inventado. */
export const PLANTAS = [
  { clave: "energia", nombre: "Central de energía" },
  { clave: "alimentos", nombre: "Planta de alimentos" },
  { clave: "cemento", nombre: "Cementera" },
  { clave: "agua", nombre: "Tratamiento de agua" },
  { clave: "abonos", nombre: "Planta de abonos" },
] as const;
export type ClavePlanta = (typeof PLANTAS)[number]["clave"];
export const CORRIENTES: { clave: string; nombre: string; de: ClavePlanta; a: ClavePlanta; texto: string; color: string }[] = [
  { clave: "vapor", nombre: "Vapor", de: "energia", a: "alimentos", texto: "El vapor que ya movió la turbina todavía calienta. La planta de alimentos lo usa para cocinar y deja de quemar gas.", color: "#ee1550" },
  { clave: "ceniza", nombre: "Ceniza", de: "energia", a: "cemento", texto: "La ceniza que la central pagaba por botar reemplaza una parte de la materia prima del cemento.", color: "#ff8a14" },
  { clave: "aguas", nombre: "Agua usada", de: "alimentos", a: "agua", texto: "El agua con que se lavó la planta de alimentos se trata, en vez de salir al río.", color: "#7a5cf0" },
  { clave: "tratada", nombre: "Agua tratada", de: "agua", a: "energia", texto: "Ya limpia, enfría la central. Son metros cúbicos que nadie saca del río.", color: "#0a57f5" },
  { clave: "residuo", nombre: "Residuo orgánico", de: "alimentos", a: "abonos", texto: "Cáscaras y sobrantes se vuelven abono, en vez de llenar un relleno.", color: "#1d6b41" },
];

export const ETAPAS: Punto[] = [
  { clave: "vibra", nombre: "Vibra distinto", texto: "Todavía no se nota con la mano, pero un medidor de vibración ya lo ve." },
  { clave: "suena", nombre: "Hace ruido", texto: "Ya se oye. El daño avanza." },
  { clave: "calienta", nombre: "Se calienta", texto: "Queda poco tiempo." },
  { clave: "para", nombre: "Se para", texto: "Falló. Toca parar la producción y cambiar lo que se dañó, y lo que dañó de paso." },
];

export const PREGUNTAS_MANTENIMIENTO = [
  "Si se daña, ¿se detiene la producción o alguien corre peligro?",
  "Antes de fallar, ¿avisa? Por ejemplo, vibra, suena, se calienta o pierde presión.",
  "¿Se gasta parejo, a las mismas horas de uso cada vez?",
];
export const RESPUESTAS_MANTENIMIENTO: Record<string, { nombre: string; texto: string }> = {
  correctivo: { nombre: "Correctivo", texto: "Déjelo trabajar hasta que falle y tenga el repuesto a la mano. Revisarlo seguido cuesta más de lo que evita." },
  predictivo: { nombre: "Predictivo", texto: "Mídalo cada cierto tiempo y actúe cuando el dato cambie. Solo se cambia lo que de verdad está mal." },
  preventivo: { nombre: "Preventivo", texto: "Cámbielo por calendario o por horas de uso, antes de que llegue a su límite." },
  prueba: { nombre: "Prueba y respaldo", texto: "No avisa ni se gasta parejo: pruébelo cada cierto tiempo y tenga uno de respaldo. Si ni así alcanza, hay que cambiar el diseño." },
};
export function queMantenimiento(r: (boolean | null)[]): keyof typeof RESPUESTAS_MANTENIMIENTO | null {
  if (r[0] === false) return "correctivo";
  if (r[0] === null) return null;
  if (r[1]) return "predictivo";
  if (r[1] === null || r[2] === null) return null;
  return r[2] ? "preventivo" : "prueba";
}

export const FORMAS: (Punto & { responde: string; falta: string })[] = [
  { clave: "modelo", nombre: "Modelo 3D", texto: "Muestra la forma y las medidas del equipo.", responde: "¿Cabe? ¿Cómo se desarma?", falta: "No sabe qué le está pasando al equipo ni qué le han hecho." },
  { clave: "scada", nombre: "SCADA", texto: "Trae las lecturas de los sensores y permite dar órdenes desde el tablero.", responde: "¿Cómo está trabajando ahora mismo?", falta: "No guarda el plano, la ficha ni quién lo revisó la última vez." },
  { clave: "gemelo", nombre: "Gemelo digital", texto: "Junta en un solo lugar el equipo, su ficha, su plano, su historia y sus datos.", responde: "¿Qué es, dónde está, cómo está y qué le toca?", falta: "Se desactualiza si nadie anota los cambios. Por eso anotarlos tiene que ser fácil." },
];

export const CARBONO: Punto[] = [
  { clave: "directas", nombre: "Lo que sale de su planta", texto: "Son las emisiones directas: el combustible que quema y las reacciones de su proceso. Se calculan con el consumo de cada combustible." },
  { clave: "electricidad", nombre: "La energía que compra", texto: "Son las emisiones indirectas. Se calculan con los kilovatios hora y con la forma en que se generaron. No en todos los productos se cobran." },
  { clave: "materiales", nombre: "Lo que ya traían sus materiales", texto: "El acero o el clínker que usted compra ya contaminó al fabricarse. Ese dato se lo tiene que pedir a su proveedor." },
  { clave: "produccion", nombre: "Las toneladas que hizo", texto: "Todo lo anterior se divide por las toneladas que salieron, producto por producto. El resultado es la cifra que le piden." },
  { clave: "pagado", nombre: "Lo que ya pagó", texto: "Si en su país ya pagó un impuesto al carbono por esa producción, guarde el soporte: se puede descontar." },
];

/** Anexo 3 del Decreto 1347 de 2021, en toneladas. */
export const UMBRALES = [
  { clave: "cloro", nombre: "Cloro", toneladas: 25 },
  { clave: "gas", nombre: "GLP o gas natural", toneladas: 200 },
  { clave: "oxigeno", nombre: "Oxígeno", toneladas: 2000 },
  { clave: "gasolina", nombre: "Gasolinas y naftas", toneladas: 25000 },
];

/** Lo que hay en el taller en miniatura. `mal` es un riesgo; lo demás está como debe. */
export const TALLER: (Punto & { mal: boolean })[] = [
  { clave: "esmeril", nombre: "Esmeril sin guarda", mal: true, texto: "Si el disco se parte, los pedazos salen hacia la cara de quien lo usa. Sin guarda no se prende." },
  { clave: "aceite", nombre: "Aceite en el piso", mal: true, texto: "Es la caída más común y la más fácil de evitar: se limpia y se busca de dónde sale." },
  { clave: "cilindro", nombre: "Cilindro de gas suelto", mal: true, texto: "Si se cae y se le parte la válvula, sale disparado. Va de pie y amarrado con cadena." },
  { clave: "extintor", nombre: "Extintor tapado con cajas", mal: true, texto: "En un incendio nadie se va a poner a mover cajas. El frente del extintor va siempre libre." },
  { clave: "cable", nombre: "Cable atravesado", mal: true, texto: "Alguien se enreda o el cable se pela. Va por arriba o dentro de una canaleta." },
  { clave: "caja", nombre: "Caja al borde del estante", mal: true, texto: "Lo pesado va abajo y nada queda asomado: una vibración basta para que caiga." },
  { clave: "tablero", nombre: "Tablero eléctrico", mal: false, texto: "Está bien: cerrado, con su señal y sin nada recostado." },
  { clave: "cascos", nombre: "Cascos en su gancho", mal: false, texto: "Está bien: a la mano y donde todos los ven." },
  { clave: "caneca", nombre: "Caneca con tapa", mal: false, texto: "Está bien: los trapos con grasa van en una caneca metálica tapada." },
];
