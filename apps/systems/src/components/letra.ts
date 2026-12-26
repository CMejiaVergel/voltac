import { Archivo } from "next/font/google";

/**
 * La letra de Voltac, para el sitio y para el panel.
 *
 * Archivo es una letra variable con eje de ancho: la misma familia va de muy angosta a
 * muy ancha, como el logotipo.
 */
export const letra = Archivo({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--letra",
  display: "swap",
});
