import { notFound } from "next/navigation";

/** Recoge lo que no es ninguna pantalla del panel, para responderlo con el menú puesto. */
export default function Resto() {
  notFound();
}
