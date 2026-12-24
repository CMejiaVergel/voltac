import { correrAgente, insistir } from "./agente.mjs";
import { leerCalendarios } from "./calendario.mjs";
import { crearCerebro } from "./cerebro.mjs";
import { leerCuota, preguntar } from "./claude.mjs";
import { config } from "./config.mjs";
import { asistir } from "./llamada.mjs";

if (!config.clave) {
  console.error("Falta PANEL_CLAVE en el archivo .env. Se crea en el panel: Meetings > Conectar asistente.");
  process.exit(1);
}
console.log(`Asistente de reuniones conectado a ${config.panel}. Déjalo abierto; Ctrl+C para cerrar.`);
if (!config.ics.length) console.log("Sin calendario: solo entrará a las reuniones que crees en el panel.");

/* Playwright captura estas señales para cerrar Chrome y el proceso se quedaba vivo.
   Se le dan unos segundos y se sale; al volver, la reunión se retoma donde iba. */
let cerrando = false;
for (const s of ["SIGTERM", "SIGINT"])
  process.once(s, () => {
    cerrando = true;
    setTimeout(() => process.exit(0), 4000);
  });

const cerebro = crearCerebro(preguntar, (g) => void insistir("consumo", g, 4).catch(() => {}));
correrAgente({ asistir, cerebro, leerCuota, cerrando: () => cerrando, leerCalendarios: config.ics.length ? leerCalendarios : null }).catch((e) => {
  console.error(e.message);
  process.exit(1);
});
