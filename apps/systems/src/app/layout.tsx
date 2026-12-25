import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Marco } from "@/components/sitio/marco/Marco";
import { AnalyticsTracker } from "@voltac/core/analytics/Tracker";
import { SERVICES, CONTACT, serviceName } from "@/content/services";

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
  description: "Quantycs controla las herramientas, el mantenimiento, la planta y los proyectos de su empresa desde una sola pantalla. También hacemos programas a la medida.",
  keywords: [
    "quantycs",
    "software de control de herramientas",
    "inventario de herramientas",
    "software de mantenimiento de equipos",
    "gemelo digital de planta",
    "software de avance de obras",
    "software a la medida",
    "colombia",
    "voltac systems",
  ],
  openGraph: {
    type: 'website',
    locale: 'es_CO',
    url: 'https://voltac.com.co',
    siteName: 'Voltac Systems',
    images: [{ url: '/og-voltac.jpg?v=3', width: 1200, height: 630, alt: 'Controle sus herramientas, su mantenimiento, su planta y sus proyectos desde una sola pantalla.' }],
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
 * asistentes de IA los datos con los que responden a "quien hace esto" -
 * direccion, telefono, cobertura (todo el pais) y horario.
 */
const organizationSchema = {
  "@context": "https://schema.org",
  "@type": ["Organization", "ProfessionalService"],
  "name": "Voltac Systems",
  "legalName": "Voltac Systems S.A.S.",
  "taxID": "901.734.603",
  "url": "https://voltac.com.co",
  "logo": "https://voltac.com.co/Logo_fondo_oscuro.png",
  "description": "Compañía colombiana de software. Hace Quantycs, un programa con cuatro módulos para bodegas, talleres, plantas y obras: herramientas, mantenimiento, planta digital y proyectos. También construye programas a la medida. Trabaja con empresas de todo el país.",
  "foundingDate": "2024",
  "foundingLocation": "Colombia",
  "areaServed": "Colombia",
  "knowsLanguage": "es",
  "image": "https://voltac.com.co/og-voltac.jpg?v=3",
  "brand": { "@type": "Brand", "name": "Quantycs" },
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
        "name": svc.product ? `${serviceName(svc)}: ${svc.title.toLowerCase()}` : svc.title,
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
