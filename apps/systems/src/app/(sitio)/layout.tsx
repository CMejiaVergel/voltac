import type { ReactNode } from "react";
import { Archivo } from "next/font/google";
import { Cabecera } from "@/components/sitio/marco/Cabecera";
import { Pie } from "@/components/sitio/marco/Pie";
import "./sitio.css";

/**
 * Marco del sitio público. El panel no pasa por aquí: ni la letra, ni los
 * estilos, ni la cabecera de este archivo llegan a `/admin`.
 *
 * Archivo es una letra variable con eje de ancho: la misma familia va de muy
 * angosta a muy ancha, como el logotipo.
 */
const archivo = Archivo({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--letra",
  display: "swap",
});

/* Corre antes de pintar. Si la persona no pidió menos movimiento, las escenas
   toman su alto completo desde el primer cuadro y nada salta después. Si recarga,
   vuelve atrás o va a un punto de la página, no se aplaza ninguna sección
   (`motor/luego.ts`): sin las alturas de verdad quedaría en otro lado. */
const ANTES = `try{const s=document.currentScript.parentElement.dataset;if(!matchMedia("(prefers-reduced-motion: reduce)").matches)s.movimiento="si";if(location.hash||performance.getEntriesByType("navigation")[0]?.type!=="navigate")s.entera="si";addEventListener("click",e=>{if(e.target.closest?.('a[href*="#"]'))s.entera="si"},true)}catch(e){}`;

export default function SitioLayout({ children }: { children: ReactNode }) {
  return (
    <div className={`sitio ${archivo.variable}`} suppressHydrationWarning>
      <script dangerouslySetInnerHTML={{ __html: ANTES }} />
      <a href="#contenido" className="salto">
        Saltar al contenido
      </a>
      <Cabecera />
      <main id="contenido">{children}</main>
      <Pie />
    </div>
  );
}
