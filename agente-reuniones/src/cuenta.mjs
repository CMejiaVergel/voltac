import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { PERFIL } from "./config.mjs";

/**
 * Abre Chrome normal con el perfil del asistente para que la persona inicie
 * sesión a mano. La contraseña no pasa por este programa.
 */
const chrome = [process.env.PROGRAMFILES, process.env["PROGRAMFILES(X86)"], process.env.LOCALAPPDATA]
  .filter(Boolean)
  .map((d) => join(d, "Google", "Chrome", "Application", "chrome.exe"))
  .find(existsSync);

if (!chrome) {
  console.error("No encuentro Google Chrome en este equipo.");
  process.exit(1);
}
spawn(chrome, [`--user-data-dir=${PERFIL}`, "--no-first-run", "https://accounts.google.com"], { stdio: "ignore", detached: true }).unref();
console.log("Inicia sesión con la cuenta que usará el asistente y cierra esa ventana al terminar.");
console.log("Mejor una cuenta aparte, llamada por ejemplo «Asistente Voltac (transcribe)»: ese nombre verán los demás.");
