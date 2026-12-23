import { chromium } from "playwright-core";
import { PERFIL, config } from "./config.mjs";
import { leerCalendarios } from "./calendario.mjs";
import { preguntar } from "./claude.mjs";
import { panel } from "./panel.mjs";

/** Con qué cuenta entrará el asistente. Sin cuenta, Meet no lo deja pasar. */
async function cuentaDeGoogle() {
  const ctx = await chromium.launchPersistentContext(PERFIL, { channel: "chrome", headless: false, args: ["--mute-audio"] }).catch(() => {
    throw new Error("No se pudo abrir el Chrome del asistente. Cierra su ventana si está abierta o espera a que salga de la reunión.");
  });
  try {
    const page = ctx.pages()[0] ?? (await ctx.newPage());
    await page.goto("https://meet.google.com/?hl=es-419", { waitUntil: "domcontentloaded", timeout: 30_000 });
    const etiqueta = await page.locator('[aria-label^="Cuenta de Google:"]').first().getAttribute("aria-label", { timeout: 12_000 }).catch(() => null);
    if (!etiqueta) throw new Error("Sin sesión iniciada: el asistente no podrá entrar a Meet. Ejecuta npm run cuenta");
    return etiqueta.replace(/^Cuenta de Google:\s*/, "").replace(/\s+/g, " ").trim();
  } finally {
    await ctx.close().catch(() => {});
  }
}

/** Comprueba las conexiones antes de confiarle una reunión de verdad. */
const pruebas = {
  Google: cuentaDeGoogle,
  Panel: async () => `${(await panel("listar")).reuniones.length} reuniones`,
  Calendario: async () => (config.ics.length ? `${(await leerCalendarios()).eventos.length} videollamadas próximas` : "sin configurar (opcional)"),
  Claude: async () => (await preguntar({ sistema: "Responde solo: listo", mensaje: "¿Listo?", modelo: config.modeloVivo, limiteMs: 60_000 })).texto,
};
let mal = 0;
for (const [nombre, f] of Object.entries(pruebas)) {
  try {
    console.log(`OK     ${nombre}: ${await f()}`);
  } catch (e) {
    mal++;
    console.log(`FALLA  ${nombre}: ${e.message}`);
  }
}
process.exitCode = mal ? 1 : 0;
