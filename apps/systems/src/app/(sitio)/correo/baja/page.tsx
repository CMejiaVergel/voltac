import type { Metadata } from "next";
import { Baja } from "@/components/sitio/contacto/Baja";
import { baseCorreos, firmaValida } from "@/lib/correos/base";
import "@/components/sitio/lectura/lectura.css";

export const metadata: Metadata = { title: "Dejar de recibir correos", robots: { index: false, follow: false } };

/** «ana@empresa.com» → «a•••@empresa.com»: el enlace se puede reenviar, y el correo es de otra persona. */
const tapado = (email: string) => email.replace(/^(.)[^@]*/, "$1•••");

export default async function BajaPage({ searchParams }: { searchParams: Promise<{ c?: string; f?: string }> }) {
  const { c, f } = await searchParams;
  const id = Number(c);
  const fila = Number.isInteger(id) && firmaValida("baja", id, f) ? await (await baseCorreos()).get("SELECT email, estado FROM correo_contactos WHERE id = ?", [id]) : null;
  return (
    <div className="legal" data-abre="claro">
      <header>
        <h1>{fila ? "¿Quiere dejar de recibir nuestros correos?" : "Este enlace no sirve"}</h1>
        {fila ? <Baja correo={tapado(fila.email)} direccion={`/api/correos/baja?c=${id}&f=${encodeURIComponent(f!)}`} ya={fila.estado === "baja"} /> : <p>Ábralo directamente desde el correo que le enviamos, o respóndalo y lo quitamos de la lista.</p>}
      </header>
    </div>
  );
}
