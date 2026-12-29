import { Archivo } from "next/font/google";

/**
 * La letra del panel, la misma en las dos marcas.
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
