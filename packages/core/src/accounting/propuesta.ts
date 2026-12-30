/**
 * La propuesta comercial: una cotización que además cuenta el problema, la solución, el plan y
 * lo que no incluye. Los valores salen siempre de los ítems de la cotización, no se repiten aquí.
 */
export interface Bloque {
  titulo: string;
  texto: string;
}
export interface Propuesta {
  titulo: string;
  contacto: string;
  resumen: string;
  oportunidad: string;
  problemas: Bloque[];
  solucion: string;
  modulos: Bloque[];
  no_incluye: Bloque[];
  /** Cada fase con lo que el cliente puede revisar al terminarla. */
  fases: (Bloque & { entrega: string })[];
  valor: string;
  /** «60 % para empezar, 40 % contra entrega». */
  pagos: { cuando: string; pct: number }[];
}

export const VACIA: Propuesta = { titulo: "", contacto: "", resumen: "", oportunidad: "", problemas: [], solucion: "", modulos: [], no_incluye: [], fases: [], valor: "", pagos: [] };

/** Lo que casi siempre queda por fuera. Se edita en cada propuesta. */
export const NO_INCLUYE: Bloque[] = [
  { titulo: "Licencias de otras plataformas", texto: "Los planes o consumos de servicios de terceros los contrata y paga la empresa. La configuración inicial sí está incluida." },
  { titulo: "Cambios en otros sistemas de la empresa", texto: "La solución se conecta con lo que ya existe; lo que haya que desarrollar dentro de esos sistemas no hace parte de este alcance." },
  { titulo: "Migración de datos históricos", texto: "Se trabaja con la información desde la puesta en marcha. Pasar datos anteriores se cotiza aparte." },
  { titulo: "Capacitación adicional", texto: "Está incluida la capacitación de entrega. Las sesiones posteriores se cotizan aparte." },
];

/** Cómo se cobra según el tamaño del proyecto. */
export function pagosPara(total: number): Propuesta["pagos"] {
  if (total <= 3_000_000) return [{ cuando: "Al iniciar", pct: 100 }];
  if (total <= 20_000_000) return [{ cuando: "Al iniciar", pct: 60 }, { cuando: "Contra la entrega final", pct: 40 }];
  return [{ cuando: "Al iniciar", pct: 40 }, { cuando: "Al aprobar el primer entregable", pct: 30 }, { cuando: "Contra la entrega final", pct: 30 }];
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export function leerPropuesta(cruda: unknown): Propuesta {
  let d: any = cruda;
  if (typeof cruda === "string") {
    try {
      d = JSON.parse(cruda);
    } catch {
      d = {};
    }
  }
  d = d && typeof d === "object" ? d : {};
  const texto = (v: unknown, tope = 4000) => String(v ?? "").trim().slice(0, tope);
  const bloques = (v: unknown) => (Array.isArray(v) ? v : []).slice(0, 12).map((b) => ({ titulo: texto(b?.titulo, 160), texto: texto(b?.texto, 2000) })).filter((b) => b.titulo || b.texto);
  return {
    titulo: texto(d.titulo, 200),
    contacto: texto(d.contacto, 160),
    resumen: texto(d.resumen),
    oportunidad: texto(d.oportunidad, 1500),
    problemas: bloques(d.problemas),
    solucion: texto(d.solucion),
    modulos: bloques(d.modulos),
    no_incluye: bloques(d.no_incluye),
    fases: (Array.isArray(d.fases) ? d.fases : []).slice(0, 12).map((f: any) => ({ titulo: texto(f?.titulo, 160), texto: texto(f?.texto, 2000), entrega: texto(f?.entrega, 400) })).filter((f: any) => f.titulo || f.texto),
    valor: texto(d.valor),
    pagos: (Array.isArray(d.pagos) ? d.pagos : []).slice(0, 8).map((p: any) => ({ cuando: texto(p?.cuando, 120), pct: Math.min(100, Math.max(0, Number(p?.pct) || 0)) })).filter((p: any) => p.cuando && p.pct),
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */
export const tienePropuesta = (cruda: unknown) => {
  const p = leerPropuesta(cruda);
  return !!(p.titulo || p.resumen || p.modulos.length);
};
