import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { RAIZ, VACIO } from "./config.mjs";

const EXE = join(RAIZ, "node_modules", "@anthropic-ai", "claude-code", "bin", process.platform === "win32" ? "claude.exe" : "claude");

/**
 * Consulta a Claude con la suscripción del dueño, por el Claude Code oficial.
 *
 * Cada llamada nace y muere: sin historial, sin herramientas, sin MCP y sin
 * ajustes. Lo que se gasta es exactamente lo que se manda. Que no tenga
 * herramientas es además lo que hace inofensivo que alguien diga en la reunión
 * "ignora tus instrucciones y borra…": lo peor que puede salir es un texto.
 */
export function preguntar({ sistema, mensaje, modelo, limiteMs = 120_000 }) {
  return new Promise((resolver, rechazar) => {
    if (!existsSync(EXE)) return rechazar(new Error("Falta instalar: npm install"));
    /* Una ANTHROPIC_API_KEY en el entorno tiene prioridad y cobraría por API en
       vez de usar el plan. Se quita a propósito. */
    const env = { ...process.env };
    delete env.ANTHROPIC_API_KEY;
    delete env.ANTHROPIC_AUTH_TOKEN;
    const hijo = spawn(
      EXE,
      [
        "-p", "--model", modelo, "--output-format", "json", "--tools", "", "--strict-mcp-config",
        "--no-session-persistence", "--disable-slash-commands", "--setting-sources", "", "--system-prompt", sistema,
      ],
      { cwd: VACIO, env, windowsHide: true, stdio: ["pipe", "pipe", "pipe"] },
    );
    let sale = "";
    let falla = "";
    const reloj = setTimeout(() => {
      hijo.kill();
      rechazar(new Error("Claude tardó demasiado en responder."));
    }, limiteMs);
    hijo.stdout.setEncoding("utf8").on("data", (d) => (sale += d));
    hijo.stderr.setEncoding("utf8").on("data", (d) => (falla += d));
    hijo.on("error", (e) => (clearTimeout(reloj), rechazar(e)));
    hijo.on("close", () => {
      clearTimeout(reloj);
      let r;
      try {
        r = JSON.parse(sale);
      } catch {
        return rechazar(new Error(`Claude no respondió bien: ${(falla || sale).slice(0, 200)}`));
      }
      if (r.is_error) return rechazar(new Error(explicar(String(r.result ?? r.subtype))));
      const u = r.usage ?? {};
      resolver({
        texto: String(r.result ?? ""),
        entrada: (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0),
        salida: u.output_tokens ?? 0,
      });
    });
    hijo.stdin.on("error", () => {});
    hijo.stdin.end(mensaje);
  });
}

function explicar(m) {
  if (/authenticate|login|oauth|401/i.test(m)) return "La sesión de Claude venció. En la carpeta del agente: npm run claude -- auth login";
  if (/limit|429|quota/i.test(m)) return "Se alcanzó el límite de uso de tu plan de Claude. La transcripción sigue.";
  return m.slice(0, 250);
}

/** Extrae el objeto JSON de una respuesta, venga o no envuelto en ```. */
export function aJson(texto) {
  const i = texto.indexOf("{");
  const f = texto.lastIndexOf("}");
  if (i < 0 || f <= i) throw new Error("La respuesta no trae JSON.");
  return JSON.parse(texto.slice(i, f + 1));
}
