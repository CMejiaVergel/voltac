import { spawn } from "node:child_process";
import { chromium } from "playwright-core";
import { PERFIL } from "./config.mjs";

const LINUX = process.platform === "linux";

/**
 * Pantalla virtual para un servidor sin escritorio. Nace con la llamada y muere
 * con ella: el resto del tiempo no hay ni pantalla ni Chrome gastando memoria.
 */
export function encenderPantalla(medidas = "1280x800x24") {
  if (!LINUX || process.env.DISPLAY) return Promise.resolve({ display: process.env.DISPLAY, apagar() {} });
  return new Promise((resolver, rechazar) => {
    // Xvfb elige un número libre y lo escribe por el descriptor 3.
    const x = spawn("Xvfb", ["-displayfd", "3", "-screen", "0", medidas, "-nolisten", "tcp"], { stdio: ["ignore", "ignore", "ignore", "pipe"] });
    const reloj = setTimeout(() => (x.kill(), rechazar(new Error("La pantalla virtual no arrancó."))), 15_000);
    x.on("error", () => (clearTimeout(reloj), rechazar(new Error("Falta Xvfb en el servidor: servidor/instalar.sh"))));
    x.on("exit", () => (clearTimeout(reloj), rechazar(new Error("La pantalla virtual se cerró."))));
    let n = "";
    x.stdio[3].setEncoding("utf8").on("data", (d) => {
      n += d;
      if (!n.includes("\n")) return;
      clearTimeout(reloj);
      resolver({ display: `:${n.trim()}`, apagar: () => x.kill() });
    });
  });
}

/** Abre el Chrome del asistente. Al cerrar el contexto se apaga también la pantalla. */
export async function abrirChrome() {
  const pantalla = await encenderPantalla();
  try {
    const ctx = await chromium.launchPersistentContext(PERFIL, {
      channel: "chrome",
      headless: false,
      viewport: null,
      locale: "es-419",
      // Playwright lo apaga por defecto; en un servidor compartido tiene que estar.
      chromiumSandbox: LINUX ? true : undefined,
      env: pantalla.display ? { ...process.env, DISPLAY: pantalla.display } : undefined,
      /* Sin sonido: si no, la reunión se oiría dos veces y el micrófono del dueño
         la devolvería a la llamada. No se conceden micrófono ni cámara. */
      args: ["--mute-audio", "--window-size=1100,760"],
    });
    ctx.once("close", pantalla.apagar);
    return ctx;
  } catch (e) {
    pantalla.apagar();
    throw e;
  }
}
