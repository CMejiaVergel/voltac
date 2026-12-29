import type { NextConfig } from "next";
import { baseConfig } from "@voltac/core/next-config";

/* La configuracion comun vive en el nucleo y la comparten las dos marcas.
   Aqui solo lo propio de esta aplicacion. */
const nextConfig: NextConfig = {
  ...baseConfig,
  // El blog se llamó «Noticias» hasta diciembre de 2026: lo que ya se compartió sigue abriendo.
  async redirects() {
    return [
      { source: "/noticias", destination: "/blog", permanent: true },
      { source: "/noticias/:resto*", destination: "/blog/:resto*", permanent: true },
    ];
  },
};

export default nextConfig;
