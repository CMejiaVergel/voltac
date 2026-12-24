import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Marco } from "@/components/sitio/marco/Marco";
import { AnalyticsTracker } from "@voltac/core/analytics/Tracker";
import { SERVICES, CONTACT } from "@/content/services";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL('https://voltac.com.co'),
  title: {
    default: "Voltac Systems | Software para plantas, obras y bodegas",
    template: "%s | Voltac Systems"
  },
  description: "Le construimos el software que su empresa necesita: quién tiene cada herramienta, qué hay en la planta y cómo va la obra. En dos semanas lo tiene andando.",
  keywords: [
    "software para plantas industriales",
    "control de herramientas y equipos",
    "inventario de herramientas",
    "gemelo digital",
    "avance de obras",
    "software a la medida",
    "taller de inteligencia artificial para empresas",
    "cartagena",
    "colombia",
    "voltac systems",
  ],
  openGraph: {
    type: 'website',
    locale: 'es_CO',
    url: 'https://voltac.com.co',
    siteName: 'Voltac Systems',
    images: [{ url: '/og-voltac.jpg?v=2', width: 1200, height: 630, alt: 'Voltac Systems. Le construimos el software que su empresa necesita.' }],
  },
  twitter: { card: 'summary_large_image' },
  alternates: { canonical: '/' },
  // Sin canonical, una misma pagina puede indexarse por varias URLs con
  // parametros y competir consigo misma. Los limites de snippet en -1 dejan que
  // buscadores y asistentes citen parrafos completos en vez de dos lineas.
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-snippet': -1, 'max-image-preview': 'large', 'max-video-preview': -1 },
  },
};

/**
 * Datos estructurados de la compania.
 *
 * Se declara como ProfessionalService (subtipo de LocalBusiness) ademas de
 * Organization: eso habilita el panel de negocio local en Google y le da a los
 * asistentes de IA los datos con los que responden a "quien hace esto en
 * Cartagena" - direccion, telefono, cobertura y horario.
 */
const organizationSchema = {
  "@context": "https://schema.org",
  "@type": ["Organization", "ProfessionalService"],
  "name": "Voltac Systems",
  "legalName": "Voltac Systems S.A.S.",
  "taxID": "901.734.603",
  "url": "https://voltac.com.co",
  "logo": "https://voltac.com.co/Logo_fondo_oscuro.png",
  "description": "Compañía colombiana de tecnología con sede en Cartagena. Hace software para plantas, obras y bodegas: control de herramientas y equipos, avance de obras, planos convertidos en un mapa de la planta y programas a la medida.",
  "foundingDate": "2024",
  "foundingLocation": "Colombia",
  "areaServed": "Colombia",
  "knowsLanguage": "es",
  "image": "https://voltac.com.co/og-voltac.jpg?v=2",
  "priceRange": "$$",
  "address": {
    "@type": "PostalAddress",
    "streetAddress": "Urbanizacion Britania",
    "addressLocality": "Cartagena de Indias",
    "addressRegion": "Bolivar",
    "addressCountry": "CO",
  },
  "geo": { "@type": "GeoCoordinates", "latitude": 10.391, "longitude": -75.4794 },
  "openingHoursSpecification": [
    {
      "@type": "OpeningHoursSpecification",
      "dayOfWeek": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
      "opens": "08:00",
      "closes": "18:00",
    },
  ],
  "telephone": CONTACT.phone,
  "email": CONTACT.email,
  "hasOfferCatalog": {
    "@type": "OfferCatalog",
    "name": "Servicios",
    "itemListElement": SERVICES.map((svc) => ({
      "@type": "Offer",
      "itemOffered": {
        "@type": "Service",
        "name": svc.title,
        "description": svc.description,
        "url": `https://voltac.com.co/servicios#${svc.slug}`,
      },
    })),
  },
  "contactPoint": {
    "@type": "ContactPoint",
    "contactType": "ventas",
    "email": CONTACT.email,
    "telephone": CONTACT.phone,
    "areaServed": "CO",
    "availableLanguage": "Spanish"
  },
  "sameAs": ["https://github.com/CMejiaVergel"]
};

const websiteSchema = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "name": "Voltac Systems",
  "url": "https://voltac.com.co",
  "inLanguage": "es-CO",
  "publisher": { "@type": "Organization", "name": "Voltac Systems" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`${inter.variable} antialiased h-full scroll-smooth`}
    >
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteSchema) }}
        />
      </head>
      <body className="min-h-full flex flex-col font-sans">
        <Marco>{children}</Marco>
        <AnalyticsTracker />
      </body>
    </html>
  );
}
