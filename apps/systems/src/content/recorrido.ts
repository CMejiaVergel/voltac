/**
 * Las paradas del inicio, en orden.
 *
 * Cada parada es una pantalla completa. Un gesto corto lleva a la siguiente y la
 * animación de por medio se ve entera, con su propio tiempo (`motor/guia.ts`).
 * Cada solución sigue el mismo ritmo: la pregunta, verla resuelta y cuánto vale.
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
      { nombre: "Empezar el recorrido", dura: 2900 },
      { nombre: "Escoja su pregunta", dura: 1150 },
    ],
  },
  {
    id: "herramientas",
    paradas: [
      { nombre: "¿Quién tiene la herramienta?", dura: 1200 },
      { nombre: "Vea la respuesta", dura: 1900 },
      { nombre: "Cómo funciona y cuánto vale", dura: 850, angosta: true },
    ],
  },
  {
    id: "informes",
    paradas: [
      { nombre: "¿Ya está el informe?", dura: 1200 },
      { nombre: "Vea cómo se hace", dura: 1350 },
      { nombre: "Cómo funciona y cuánto vale", dura: 850, angosta: true },
    ],
  },
  {
    id: "planta",
    paradas: [
      { nombre: "¿Qué válvula es esta?", dura: 1200 },
      { nombre: "Abra su hoja de vida", dura: 1700 },
      { nombre: "Cómo funciona y cuánto vale", dura: 850, angosta: true },
    ],
  },
  {
    id: "obras",
    paradas: [
      { nombre: "¿Cómo va la obra?", dura: 1150 },
      { nombre: "Así lo cuenta la obra", dura: 1100 },
      { nombre: "Así lo ve su cliente", dura: 1100 },
      { nombre: "Cómo probarlo gratis", dura: 850, angosta: true },
    ],
  },
  {
    id: "medida",
    paradas: [
      { nombre: "¿Y si lo nuestro es distinto?", dura: 1200 },
      { nombre: "Vea el conteo", dura: 2700 },
      { nombre: "Cómo funciona y cuánto vale", dura: 850, angosta: true },
    ],
  },
  { id: "empieza", paradas: [{ nombre: "Así se empieza", dura: 1150 }] },
  { id: "informacion", paradas: [{ nombre: "¿Y mi información?", dura: 1100 }] },
  { id: "quien", paradas: [{ nombre: "Quién está detrás", dura: 1100 }] },
  { id: "cierre", paradas: [{ nombre: "Hablemos", dura: 1200 }] },
  { id: "noche", paradas: [{ nombre: "Contacto", dura: 1100 }] },
];

/** Cuántas pantallas ocupa una escena: `--pc` en las anchas, `--cel` en las angostas. */
export function pantallas(id: string): Record<"--pc" | "--cel", number> {
  const paradas = RECORRIDO.find((e) => e.id === id)?.paradas ?? [];
  return { "--pc": paradas.filter((p) => !p.angosta).length, "--cel": paradas.length };
}
