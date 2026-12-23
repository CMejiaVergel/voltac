import { config } from "./config.mjs";
import { leerCalendarios } from "./calendario.mjs";
import { preguntar } from "./claude.mjs";
import { panel } from "./panel.mjs";

/** Comprueba las tres conexiones antes de confiarle una reunión de verdad. */
const pruebas = {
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
