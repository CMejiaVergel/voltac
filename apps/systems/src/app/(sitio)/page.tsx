import { Cierre } from "@/components/sitio/escenas/Cierre";
import { Empieza } from "@/components/sitio/escenas/Empieza";
import { Herramientas } from "@/components/sitio/escenas/Herramientas";
import { Informacion } from "@/components/sitio/escenas/Informacion";
import { Mantenimiento } from "@/components/sitio/escenas/Mantenimiento";
import { Medida } from "@/components/sitio/escenas/Medida";
import { Obras } from "@/components/sitio/escenas/Obras";
import { Planta } from "@/components/sitio/escenas/Planta";
import { Portada } from "@/components/sitio/escenas/Portada";
import { Quien } from "@/components/sitio/escenas/Quien";
import { GuiaDia } from "@/components/sitio/marco/GuiaDia";

/**
 * El inicio se recorre como un día de trabajo (`content/jornada.ts`), parada por
 * parada (`content/recorrido.ts`).
 */
export default function Inicio() {
  return (
    <>
      <Portada />
      <Herramientas />
      <Mantenimiento />
      <Planta />
      <Obras />
      <Medida />
      <Empieza />
      <Informacion />
      <Quien />
      <Cierre />
      <GuiaDia />
    </>
  );
}
