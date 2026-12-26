import type { ReactNode } from "react";
import { Archivo } from "next/font/google";
import { Cabecera } from "@/components/sitio/marco/Cabecera";
import { Pie } from "@/components/sitio/marco/Pie";
import { GUIADA, LETRA_MAXIMA } from "@/components/sitio/motor/modo";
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

/* Corre antes de pintar, para que nada salte después.
   En el inicio, si la pantalla da, las escenas quedan por paradas desde el primer
   cuadro (`motor/guia.ts`). Si va a retomar en otra parada, no alcanza a mostrar la
   portada; y si el código no llega, la página se lee de corrido.
   En las demás, quien recarga, vuelve atrás o va a un punto de la página necesita
   todas las secciones puestas (`motor/luego.ts`): sin las alturas de verdad
   quedaría en otro lado. */
const ANTES = `try{const s=document.currentScript.parentElement.dataset;s.primera="si";if(!matchMedia("(prefers-reduced-motion: reduce)").matches)s.movimiento="si";if(location.pathname==="/"&&matchMedia(${JSON.stringify(GUIADA)}).matches&&parseFloat(getComputedStyle(document.documentElement).fontSize)<=${LETRA_MAXIMA}){s.guia="si";s.tinta="oscura";if(location.hash||history.state?.recorrido)s.vuelve="si";addEventListener("error",e=>{if(e.target.src?.includes("/_next/")&&!s.lista)delete s.guia},true)}else if(location.hash||performance.getEntriesByType("navigation")[0]?.type!=="navigate")s.entera="si";addEventListener("click",e=>{if(e.target.closest?.('a[href*="#"]'))s.entera="si"},true)}catch(e){}`;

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
