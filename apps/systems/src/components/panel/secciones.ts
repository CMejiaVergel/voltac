/**
 * El color de cada sección del panel.
 *
 * Son los de la página: Noticias es rosada en los dos lados, Contabilidad lleva el verde
 * de los libros de cuentas y el inicio, el amarillo de la portada. Así se sabe dónde se
 * está sin leer el título, que en un celular es lo que más ayuda.
 */
export interface Color {
  fondo: string;
  /** Letra que se lee sobre ese fondo: 4,5:1 o más en todas. */
  tinta: string;
}

const NOCHE: Color = { fondo: "#211f52", tinta: "#ffffff" };

export const COLOR: Record<string, Color> = {
  "/admin": { fondo: "#ffcf0d", tinta: "#17181f" },
  "/admin/leads": { fondo: "#ff7a4d", tinta: "#260b02" },
  "/admin/ia-assistant": { fondo: "#a294ff", tinta: "#17132f" },
  "/admin/meetings": { fondo: "#0b5b63", tinta: "#ffffff" },
  "/admin/accounting": { fondo: "#a9d8b4", tinta: "#0f3b2e" },
  "/admin/proyectos": { fondo: "#ff9d1f", tinta: "#241300" },
  "/admin/news": { fondo: "#f86ca9", tinta: "#2e0517" },
  "/admin/correos": { fondo: "#1d6b41", tinta: "#ffffff" },
  "/admin/contenido": { fondo: "#c70f41", tinta: "#ffffff" },
  "/admin/analytics": { fondo: "#93c3ee", tinta: "#0d2244" },
  "/admin/preview": { fondo: "#cfd8d5", tinta: "#17181f" },
  "/admin/usuarios": { fondo: "#1b2e63", tinta: "#ffffff" },
  "/admin/configuracion": NOCHE,
};

export const colorDe = (href?: string): Color => (href && COLOR[href]) || NOCHE;
