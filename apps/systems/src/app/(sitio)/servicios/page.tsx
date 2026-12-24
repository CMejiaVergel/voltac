import Link from "next/link";
import type { Metadata } from "next";
import { SERVICES, CONTACT, FAQ, MAIN_ACTION } from "@/content/services";
import { PORTAFOLIO } from "@/content/portafolio";
import { Puertas } from "@/components/sitio/servicios/Puertas";
import { Servicio } from "@/components/sitio/servicios/Servicio";
import { Precios } from "@/components/sitio/servicios/Precios";
import { Glosario, Preguntas, Proceso } from "@/components/sitio/servicios/Apoyo";
import "@/components/sitio/servicios/servicios.css";

export const metadata: Metadata = {
  title: "Servicios",
  description:
    "Control de herramientas y equipos, taller de informes con inteligencia artificial, la planta en una pantalla, avance de obras y programas a la medida. Qué incluye cada uno y cuánto vale.",
  keywords: [
    "control de herramientas y equipos",
    "inventario de herramientas para contratistas",
    "gemelo digital de planta",
    "seguimiento de avance de obra",
    "software a la medida Colombia",
    "taller de inteligencia artificial para empresas",
  ],
  alternates: { canonical: "/servicios" },
};

const serviceCatalogSchema = {
  "@context": "https://schema.org",
  "@type": "ItemList",
  name: "Servicios de Voltac Systems",
  description: "Software para plantas, obras y bodegas.",
  itemListElement: SERVICES.map((svc, i) => ({
    "@type": "ListItem",
    position: i + 1,
    item: {
      "@type": "Service",
      name: svc.title,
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
          <h1>Cada servicio responde una pregunta.</h1>
          <p>Escoja la que más le toca hacer. Ahí están la respuesta, lo que incluye y cuánto vale.</p>
        </div>
        <Puertas />
      </section>

      {PORTAFOLIO.map((entrada) => (
        <Servicio key={entrada.clave} {...entrada} />
      ))}

      <Precios />
      <Proceso />
      <Glosario />
      <Preguntas />

      <section className="invita" data-luego="">
        <h2>¿Su pregunta no está aquí?</h2>
        <div className="invita__resto">
          <p>
            Cuéntenosla. En 30 minutos ve algo parecido funcionando y sale con un precio y una fecha. Sin
            costo y sin compromiso.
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
