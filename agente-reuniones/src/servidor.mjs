import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import "./config.mjs";

/** Desde el PC: tareas del asistente que vive en el servidor. */
const servidor = process.env.SERVIDOR_SSH;
if (!servidor) {
  console.error("Falta SERVIDOR_SSH en el archivo .env (usuario@servidor).");
  process.exit(1);
}
const llave = join(homedir(), ".ssh", process.env.SERVIDOR_LLAVE || "voltac_vps");
const base = existsSync(llave) ? ["-i", llave, servidor] : [servidor];
const como = "cd /opt/voltac-reuniones && ./servidor/como-asistente.sh";

const tareas = {
  // Pantalla del servidor en el navegador de este PC, por el túnel cifrado.
  cuenta: () => {
    const h = spawn("ssh", ["-L", "6080:127.0.0.1:6080", "-o", "ExitOnForwardFailure=yes", ...base, `${como} node src/cuenta-servidor.mjs`], { stdio: ["pipe", "pipe", "inherit"] });
    h.stdout.setEncoding("utf8").on("data", (d) => {
      const url = d.match(/ABRIR (\S+)/)?.[1];
      if (!url) return process.stdout.write(d);
      console.log("Se abre en tu navegador. Inicia sesión con la cuenta del asistente y, al terminar, cierra ese Chrome con la X.");
      if (process.platform === "win32") spawn("rundll32", ["url.dll,FileProtocolHandler", url], { stdio: "ignore" });
      else console.log(url);
    });
    return h;
  },
  claude: () => spawn("ssh", ["-t", ...base, `${como} npm run --silent claude -- auth login`], { stdio: "inherit" }),
  revisar: () => spawn("ssh", [...base, `${como} node src/revisar.mjs`], { stdio: "inherit" }),
  registro: () => spawn("ssh", [...base, "journalctl -u voltac-reuniones -n 60 --no-pager"], { stdio: "inherit" }),
};
const t = tareas[process.argv[2]];
if (!t) {
  console.error(`Tareas: ${Object.keys(tareas).join(", ")}`);
  process.exit(1);
}
t().on("exit", (c) => process.exit(c ?? 0));
