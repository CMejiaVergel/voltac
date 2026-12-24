import Link from "next/link";
import type { Metadata } from "next";
import { SERVICES, CONTACT, FAQ } from "@/content/services";
import { PORTAFOLIO } from "@/content/portafolio";
import { Puertas } from "@/components/sitio/servicios/Puertas";
import { Servicio } from "@/components/sitio/servicios/Servicio";
import { Paquetes } from "@/components/sitio/servicios/Paquetes";
import { Glosario, Preguntas, Proceso } from "@/components/sitio/servicios/Apoyo";
import "@/components/sitio/servicios/servicios.css";

export const metadata: Metadata = {
  title: "Servicios",
  description:
    "Servicios para que su organización deje de perder horas en trabajo manual: diagnóstico, automatización, atención automática de clientes 24 horas, programas a la medida, información para decidir, presencia digital y cumplimiento normativo.",
  keywords: [
    "automatización de tareas repetitivas",
    "asistente de whatsapp para empresas",
    "software a la medida colombia",
    "consultoría en inteligencia artificial",
    "tableros de control empresariales",
    "reportes a entidades de control",
    "digitalización de operaciones",
  ],
  alternates: { canonical: '/servicios' },
};

const serviceCatalogSchema = {
  "@context": "https://schema.org",
  "@type": "ItemList",
  name: "Portafolio de servicios Voltac Systems 2026",
  description:
    "Servicios de tecnología orientados a reducir trabajo manual, atender clientes de forma automática y cumplir requisitos normativos a tiempo.",
  itemListElement: SERVICES.map((svc, i) => ({
    "@type": "ListItem",
    position: i + 1,
    item: {
      "@type": "Service",
      name: svc.title,
      description: svc.description,
      url: `${CONTACT.site}/servicios#${svc.slug}`,
      areaServed: ["Colombia", "Latinoamérica"],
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
          <h1>Servicios con un mismo objetivo.</h1>
          <p>
            Cada servicio resuelve un problema concreto. Se contratan por separado o combinados,
            según lo que hoy más le esté costando. Si no sabe por dónde empezar, se empieza por el
            primero.
          </p>
        </div>
        <Puertas />
      </section>

      {PORTAFOLIO.map((entrada) => (
        <Servicio key={entrada.clave} {...entrada} />
      ))}

      <Paquetes />
      <Proceso />
      <Glosario />
      <Preguntas />

      <section className="invita" data-luego="">
        <h2>¿Su caso no aparece en la lista?</h2>
        <div className="invita__resto">
          <p>
            Cuéntenos qué tarea le está consumiendo más tiempo. Le decimos con franqueza si tiene
            solución, cuál sería y en cuánto tiempo se vería el resultado. Son 30 minutos, sin costo
            y sin compromiso.
          </p>
          <div>
            <Link href="/cotizar" className="boton">
              Agendar conversación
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
