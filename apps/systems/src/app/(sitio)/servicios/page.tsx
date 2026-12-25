import Link from "next/link";
import type { Metadata } from "next";
import { CONTACT, FAQ, MAIN_ACTION, SERVICES, serviceBySlug, serviceName } from "@/content/services";
import { PORTAFOLIO } from "@/content/portafolio";
import { Puertas } from "@/components/sitio/servicios/Puertas";
import { Servicio } from "@/components/sitio/servicios/Servicio";
import { Glosario, Preguntas, Proceso } from "@/components/sitio/servicios/Apoyo";
import "@/components/sitio/servicios/servicios.css";

export const metadata: Metadata = {
  title: "Servicios",
  description:
    "Quantycs controla herramientas, mantenimiento, plantas y proyectos desde una sola pantalla. Cómo funciona cada módulo y qué incluye. También hacemos programas a la medida.",
  keywords: [
    "software de control de herramientas",
    "inventario de herramientas para contratistas",
    "software de mantenimiento de equipos",
    "gemelo digital de planta",
    "software de avance de obra",
    "software a la medida Colombia",
  ],
  alternates: { canonical: "/servicios" },
};

const serviceCatalogSchema = {
  "@context": "https://schema.org",
  "@type": "ItemList",
  name: "Servicios de Voltac Systems",
  description: "Quantycs, el software para bodegas, talleres, plantas y obras, y programas a la medida.",
  itemListElement: SERVICES.map((svc, i) => ({
    "@type": "ListItem",
    position: i + 1,
    item: {
      "@type": "Service",
      name: svc.product ? `${serviceName(svc)}: ${svc.title.toLowerCase()}` : svc.title,
      description: `${svc.question} ${svc.answer} ${svc.description}`,
      url: `${CONTACT.site}/servicios#${svc.slug}`,
      areaServed: "Colombia",
      provider: { "@type": "Organization", name: "Voltac Systems" },
    },
  })),
};

/**
 * FAQPage: el formato que los buscadores generativos citan textualmente. Las
 * preguntas del marcado son exactamente las que se ven en la pagina; declarar
 * aqui contenido que no este visible es motivo de sancion.
 */
const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ.map((item) => ({
    "@type": "Question",
    name: item.q,
    acceptedAnswer: { "@type": "Answer", text: item.a },
  })),
};

/** Se ofrece aparte: no es un programa. */
const taller = serviceBySlug("taller-de-informes")!;

const breadcrumbSchema = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Inicio", item: CONTACT.site },
    { "@type": "ListItem", position: 2, name: "Servicios", item: CONTACT.site + "/servicios" },
  ],
};

export default function ServiciosPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(serviceCatalogSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />

      <section className="portada" data-abre="claro">
        <div className="portada__texto">
          <h1>Un programa para cada pregunta.</h1>
          <p>Quantycs tiene cuatro módulos que trabajan juntos. Si lo suyo es distinto, se lo construimos.</p>
        </div>
        <Puertas />
      </section>

      {PORTAFOLIO.map((entrada) => (
        <Servicio key={entrada.clave} {...entrada} />
      ))}

      <Servicio clave="informes" servicio={taller} />
      <Proceso />
      <Glosario />
      <Preguntas />

      <section className="invita" data-luego="">
        <h2>¿Su pregunta no está aquí?</h2>
        <div className="invita__resto">
          <p>
            Cuéntenosla. En una conversación de 30 minutos vemos si hay un módulo que le sirva o si toca
            construirlo, y cuánto cuesta.
          </p>
          <div>
            <Link href="/cotizar" className="boton">
              {MAIN_ACTION}
            </Link>
            <p className="invita__datos">
              <a href={`mailto:${CONTACT.email}`} className="enlace">
                {CONTACT.email}
              </a>
              <a href={`tel:${CONTACT.phoneHref}`} className="enlace">
                {CONTACT.phone}
              </a>
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
