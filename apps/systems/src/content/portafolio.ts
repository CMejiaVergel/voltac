import { JORNADA } from "./jornada";
import { SERVICES, type Service } from "./services";

export interface Entrada {
  /** Nombre corto que usan las fotos y los estilos. */
  clave: string;
  servicio: Service;
}

/**
 * Los servicios en el orden del día, el mismo del inicio. Al final va el que no
 * tiene hora porque atiende siempre. Los textos siguen saliendo de `services.ts`.
 */
export const PORTAFOLIO: Entrada[] = [
  ...JORNADA.flatMap(({ id, slug }) => {
    const servicio = SERVICES.find((s) => s.slug === slug);
    return servicio ? [{ clave: id, servicio }] : [];
  }),
  ...SERVICES.filter((s) => !JORNADA.some((m) => m.slug === s.slug)).map((servicio) => ({
    clave: "atencion",
    servicio,
  })),
];
