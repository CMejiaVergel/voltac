/**
 * Las paradas del inicio, en orden.
 *
 * Cada parada es una pantalla completa. Un gesto corto lleva a la siguiente y la
 * animación de por medio se ve entera, con su propio tiempo (`motor/guia.ts`).
 * Cada módulo sigue el mismo ritmo: la pregunta y, enseguida, cómo la responde.
 */
export interface Parada {
  /** Lo que anuncia la guía cuando es la siguiente. */
  nombre: string;
  /** Cuánto dura el paso que lleva hasta aquí, en milisegundos. */
  dura: number;
  /** Solo en pantallas angostas. En las anchas, su contenido cabe en la anterior. */
  angosta?: boolean;
}

export interface Escena {
  id: string;
  paradas: Parada[];
}

export const RECORRIDO: Escena[] = [
  {
    id: "portada",
    paradas: [
      { nombre: "Volver al comienzo", dura: 1000 },
      { nombre: "Escoja su pregunta", dura: 1500 },
    ],
  },
  {
    id: "herramientas",
    paradas: [
      { nombre: "¿Quién tiene la herramienta?", dura: 1200 },
      { nombre: "Así lo responde", dura: 1900 },
    ],
  },
  {
    id: "mantenimiento",
    paradas: [
      { nombre: "¿Cuándo se revisó este motor?", dura: 1200 },
      { nombre: "Mírelo por dentro", dura: 2600 },
      { nombre: "Así lo responde", dura: 1900 },
    ],
  },
  {
    id: "planta",
    paradas: [
      { nombre: "¿Qué válvula es esta?", dura: 1200 },
      { nombre: "Así lo responde", dura: 1700 },
    ],
  },
  {
    id: "obras",
    paradas: [
      { nombre: "¿Cómo va la obra?", dura: 1150 },
      { nombre: "Así lo cuenta la obra", dura: 1100 },
      { nombre: "Así lo responde", dura: 1100 },
    ],
  },
  {
    id: "medida",
    paradas: [
      { nombre: "¿Y si lo nuestro es distinto?", dura: 1200 },
      { nombre: "Vea el conteo", dura: 2700 },
      { nombre: "Cómo lo hacemos", dura: 850, angosta: true },
    ],
  },
  { id: "empieza", paradas: [{ nombre: "Así se empieza", dura: 1150 }] },
  { id: "informacion", paradas: [{ nombre: "¿Y mi información?", dura: 1100 }] },
  { id: "quien", paradas: [{ nombre: "Quién está detrás", dura: 1100 }] },
  { id: "cierre", paradas: [{ nombre: "Cuéntenos de su empresa", dura: 1200 }] },
  { id: "noche", paradas: [{ nombre: "Contacto", dura: 1100 }] },
];

/** Cuántas pantallas ocupa una escena: `--pc` en las anchas, `--cel` en las angostas. */
export function pantallas(id: string): Record<"--pc" | "--cel", number> {
  const paradas = RECORRIDO.find((e) => e.id === id)?.paradas ?? [];
  return { "--pc": paradas.filter((p) => !p.angosta).length, "--cel": paradas.length };
}
