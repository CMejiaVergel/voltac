import { JORNADA } from "./jornada";
import { SERVICES, type Service } from "./services";

export interface Entrada {
  /** Escena del inicio donde se cuenta. También es el nombre que usan los estilos. */
  clave: string;
  minutos: number;
  servicio: Service;
}

/** Lo que se cuenta en el inicio, en el orden del día. Los textos salen de `services.ts`. */
export const PORTAFOLIO: Entrada[] = JORNADA.flatMap(({ id, minutos, slug }) => {
  const servicio = SERVICES.find((s) => s.slug === slug);
  return servicio ? [{ clave: id, minutos, servicio }] : [];
});

export function solucion(clave: string): Service {
  const e = PORTAFOLIO.find((p) => p.clave === clave);
  if (!e) throw new Error(`No hay una solución en «${clave}»`);
  return e.servicio;
}
