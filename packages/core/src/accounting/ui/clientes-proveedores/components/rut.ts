import { pedir } from "../../../../pedir";
import type { Rut } from "../../../rut";

export type RutLeido = Rut & { cliente: { id: number; name: string } | null; proveedor: { id: number; name: string } | null };

export const subirRut = (archivo: File) => {
  const f = new FormData();
  f.append("file", archivo);
  return pedir<RutLeido>("/api/accounting/rut", { metodo: "POST", archivo: f });
};
/** Lo del RUT que va a la ficha. */
export const deRut = ({ name, document_type, document_number, dv, persona, responsabilidades, email, phone, address, ciudad, municipio, ciiu }: Rut) => ({
  name, document_type, document_number, dv, persona, responsabilidades, email, phone, address, ciudad, municipio, ciiu,
});
