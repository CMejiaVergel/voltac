import type { MetadataRoute } from "next";

/** Los que buscan y los que contestan por ChatGPT, Claude, Perplexity, Gemini, Siri y Copilot. */
const ASISTENTES = ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-SearchBot", "Claude-User", "PerplexityBot", "Perplexity-User", "Google-Extended", "GoogleOther", "Applebot-Extended", "Bingbot"];

/*
 * El panel administrativo NO se lista aqui a proposito. robots.txt es publico: escribir
 * "Disallow: /admin/" es publicar un mapa hacia la puerta que se quiere esconder. Esas rutas
 * quedan fuera del indice por la cabecera X-Robots-Tag que pone el middleware, y ademas
 * responden 404 a quien no tenga sesion.
 */
export default function robots(): MetadataRoute.Robots {
  // Las portadas de las noticias viven dentro de /api: sin esta excepcion Google no las ve.
  const regla = { allow: ["/", "/api/uploads/news/"], disallow: ["/api/"] };
  return {
    rules: [{ userAgent: "*", ...regla }, { userAgent: ASISTENTES, ...regla }],
    sitemap: "https://voltac.com.co/sitemap.xml",
  };
}
