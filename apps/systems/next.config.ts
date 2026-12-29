import type { NextConfig } from "next";
import { baseConfig } from "@voltac/core/next-config";

/* La configuracion comun vive en el nucleo y la comparten las dos marcas.
   Aqui solo lo propio de esta aplicacion. */
const nextConfig: NextConfig = {
  ...baseConfig,
  serverExternalPackages: [...(baseConfig.serverExternalPackages ?? []), "nodemailer"],
  // El blog se llamó «Noticias» hasta diciembre de 2026: lo que ya se compartió sigue abriendo.
  async redirects() {
    return [
      // Los calendarios de cada módulo son uno solo.
      { source: "/admin/contenido", destination: "/admin/calendario", permanent: false },
      { source: "/admin/accounting/calendario", destination: "/admin/calendario?ver=contabilidad", permanent: false },
      // El PDF se descargaba solo. Ahora se pide con el correo, en su artículo.
      { source: "/sitio/isa/simbolos-isa-5-1-voltac.pdf", destination: "/blog/que-es-un-pid#pedir-pdf", permanent: false },
      { source: "/noticias", destination: "/blog", permanent: true },
      { source: "/noticias/:resto*", destination: "/blog/:resto*", permanent: true },
    ];
  },
};

export default nextConfig;
