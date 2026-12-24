import type { Metadata } from "next";
import { Agenda } from "@/components/sitio/contacto/Agenda";
import { Copiar } from "@/components/sitio/contacto/Copiar";
import { Retrato } from "@/components/sitio/Retrato";
import { FOTOS } from "@/content/imagenes";
import { CONTACT } from "@/content/services";

export const metadata: Metadata = {
  title: "Contacto",
  description:
    "¿Qué es lo que más le toca preguntar en el día? Cuéntenoslo: en 30 minutos ve algo parecido funcionando. Sin costo y sin compromiso.",
  alternates: { canonical: "/cotizar" },
};

export default function CotizarPage() {
  return (
    <>
      <Agenda />

      <section className="directo" data-luego="">
        <div className="directo__foto">
          <Retrato foto={FOTOS.reloj} sizes="(max-width: 1000px) 120vw, 62vw" />
        </div>
        <div className="directo__datos">
          <div>
            <h2>Escríbanos directamente</h2>
            <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>
            <Copiar texto={CONTACT.email}>Copiar correo</Copiar>
          </div>
          <div>
            <h2>Llámenos o escríbanos por WhatsApp</h2>
            <a href={`tel:${CONTACT.phoneHref}`}>{CONTACT.phone}</a>
            <a href={CONTACT.whatsapp} target="_blank" rel="noopener noreferrer" className="copiar">
              Abrir WhatsApp
            </a>
          </div>
          <div>
            <h2>Dónde estamos</h2>
            <p>Cartagena, Sincelejo y Barranquilla</p>
            <p className="directo__nota">Trabajamos con empresas de todo el país.</p>
          </div>
        </div>
      </section>
    </>
  );
}
