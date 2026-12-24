import { Amanecer } from "@/components/sitio/escenas/Amanecer";
import { Diagnostico } from "@/components/sitio/escenas/Diagnostico";
import { Automatizacion } from "@/components/sitio/escenas/Automatizacion";
import { Operaciones } from "@/components/sitio/escenas/Operaciones";
import { Programas } from "@/components/sitio/escenas/Programas";

export default function Inicio() {
  return (
    <>
      <Amanecer />
      <Diagnostico />
      <Automatizacion />
      <Operaciones />
      <Programas />
    </>
  );
}
