import { Amanecer } from "@/components/sitio/escenas/Amanecer";
import { Diagnostico } from "@/components/sitio/escenas/Diagnostico";
import { Automatizacion } from "@/components/sitio/escenas/Automatizacion";
import { Operaciones } from "@/components/sitio/escenas/Operaciones";
import { Programas } from "@/components/sitio/escenas/Programas";
import { Informacion } from "@/components/sitio/escenas/Informacion";
import { Presencia } from "@/components/sitio/escenas/Presencia";
import { Origen } from "@/components/sitio/escenas/Origen";
import { Sectores } from "@/components/sitio/escenas/Sectores";
import { Cierre } from "@/components/sitio/escenas/Cierre";
import { CartaSolar } from "@/components/sitio/CartaSolar";

/** El inicio se recorre como un día de trabajo: ver `content/jornada.ts`. */
export default function Inicio() {
  return (
    <>
      <Amanecer />
      <Diagnostico />
      <Automatizacion />
      <Operaciones />
      <Programas />
      <Informacion />
      <Presencia />
      <Origen />
      <Sectores />
      <Cierre />
      <CartaSolar />
    </>
  );
}
