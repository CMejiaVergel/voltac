import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DATOS, PERFIL } from "./config.mjs";
import { encenderPantalla } from "./navegador.mjs";

/**
 * En el servidor: muestra el Chrome del asistente para que la persona inicie
 * sesión a mano. Solo escucha en el propio servidor, se llega por el túnel SSH
 * (npm run servidor:cuenta en el PC) y todo se apaga al cerrar Chrome.
 */
const PUERTO = 6080;
const pantalla = await encenderPantalla("1100x800x24");
const env = { ...process.env, DISPLAY: pantalla.display };
const clave = randomBytes(6).toString("base64url").slice(0, 8);
const archivo = join(DATOS, "vnc.tmp");
writeFileSync(archivo, clave + "\n", { mode: 0o600 });

const hijos = [];
const lanzar = (exe, args) => {
  const h = spawn(exe, args, { env, stdio: "ignore" });
  h.on("error", (e) => (console.error(`No arranca ${exe}: ${e.message}`), cerrar(1)));
  hijos.push(h);
  return h;
};
function cerrar(codigo = 0) {
  for (const h of hijos) h.kill();
  pantalla.apagar();
  rmSync(archivo, { force: true });
  process.exit(codigo);
}
for (const s of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(s, () => cerrar());
// Si se corta el túnel, no queda nada abierto.
process.stdin.on("end", () => cerrar()).resume();
setTimeout(() => cerrar(), 20 * 60_000);

lanzar("openbox", []);
lanzar("x11vnc", ["-display", pantalla.display, "-localhost", "-rfbport", "5987", "-passwdfile", archivo, "-forever", "-noxdamage", "-quiet"]);
lanzar("websockify", ["--web", "/usr/share/novnc", `127.0.0.1:${PUERTO}`, "127.0.0.1:5987"]);
// El mismo almacén de contraseñas que usa Playwright; con otro no leería la sesión.
const chrome = lanzar("google-chrome-stable", [`--user-data-dir=${PERFIL}`, "--password-store=basic", "--no-first-run", "--window-size=1080,760", "--window-position=0,0", "https://accounts.google.com"]);
chrome.on("exit", () => (console.log("Chrome cerrado. Sesión guardada."), cerrar()));
setTimeout(() => console.log(`ABRIR http://localhost:${PUERTO}/vnc.html#autoconnect=1&resize=scale&password=${clave}`), 3000);
