/**
 * El color de cada sección del panel.
 *
 * Son los de la página: el blog es rosado en los dos lados, Contabilidad lleva el verde de los
 * libros de cuentas y el inicio, el amarillo de la portada. Así se sabe dónde se está sin leer
 * el título, que en un celular es lo que más ayuda.
 */
export interface Color {
  fondo: string;
  /** Letra que se lee sobre ese fondo: 4,5:1 o más en todas. */
  tinta: string;
}

const NOCHE: Color = { fondo: "#211f52", tinta: "#ffffff" };

export const COLOR: Record<string, Color> = {
  "/admin": { fondo: "#ffcf0d", tinta: "#17181f" },
  "/admin/bandeja": { fondo: "#4fd0bd", tinta: "#04241f" },
  "/admin/calendario": { fondo: "#93c3ee", tinta: "#0d2244" },
  "/admin/asistente": { fondo: "#a294ff", tinta: "#17132f" },
  "/admin/clientes": { fondo: "#ff7a4d", tinta: "#260b02" },
  "/admin/leads": { fondo: "#ff7a4d", tinta: "#260b02" },
  "/admin/ia-assistant": { fondo: "#1d6b41", tinta: "#ffffff" },
  "/admin/gestion": { fondo: "#ff9d1f", tinta: "#241300" },
  "/admin/dimensionamiento": { fondo: "#4fd0bd", tinta: "#04241f" },
  "/admin/meetings": { fondo: "#0b5b63", tinta: "#ffffff" },
  "/admin/accounting": { fondo: "#a9d8b4", tinta: "#0f3b2e" },
  "/admin/news": { fondo: "#f86ca9", tinta: "#2e0517" },
  "/admin/proyectos": { fondo: "#c70f41", tinta: "#ffffff" },
  "/admin/correos": { fondo: "#1d6b41", tinta: "#ffffff" },
  "/admin/analytics": { fondo: "#1b2e63", tinta: "#ffffff" },
  "/admin/preview": { fondo: "#cfd8d5", tinta: "#17181f" },
  "/admin/usuarios": { fondo: "#1b2e63", tinta: "#ffffff" },
  "/admin/configuracion": NOCHE,
};

export const colorDe = (href?: string): Color => (href && COLOR[href]) || NOCHE;
