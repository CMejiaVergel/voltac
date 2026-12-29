import { NoEncontrada } from "@/components/sitio/lectura/NoEncontrada";
import SitioLayout from "./(sitio)/layout";

/* Las direcciones que no existen no pasan por `(sitio)`: aquí se les pone el mismo marco. */
export default function NotFound() {
  return (
    <SitioLayout>
      <NoEncontrada />
    </SitioLayout>
  );
}
