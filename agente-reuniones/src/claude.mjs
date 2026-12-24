import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { RAIZ, VACIO } from "./config.mjs";

// Se llama claude.exe también en Linux.
const EXE = join(RAIZ, "node_modules", "@anthropic-ai", "claude-code", "bin", "claude.exe");

/**
 * Consulta a Claude con la suscripción del dueño, por el Claude Code oficial.
 *
 * Cada llamada nace y muere: sin historial, sin herramientas, sin MCP y sin
 * ajustes. Lo que se gasta es exactamente lo que se manda. Que no tenga
 * herramientas es además lo que hace inofensivo que alguien diga en la reunión
 * "ignora tus instrucciones y borra…": lo peor que puede salir es un texto.
 */
export async function preguntar({ sistema, mensaje, modelo, limiteMs = 120_000 }) {
  const r = await correr(
    [
      "--model", modelo, "--tools", "", "--strict-mcp-config", "--no-session-persistence",
      "--disable-slash-commands", "--setting-sources", "", "--system-prompt", sistema,
    ],
    mensaje,
    limiteMs,
  );
  const u = r.usage ?? {};
  return {
    texto: String(r.result ?? ""),
    entrada: (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0),
    salida: u.output_tokens ?? 0,
  };
}

/** Cuánto va usado del plan, según el propio Claude Code. No consulta a ningún modelo ni gasta. */
export async function leerCuota() {
  const r = await correr(["--strict-mcp-config", "--no-session-persistence", "--setting-sources", ""], "/usage", 30_000);
  return aCuota(String(r.result ?? ""));
}

export function aCuota(texto) {
  const de = (re) => {
    const linea = texto.split("\n").find((l) => re.test(l)) ?? "";
    const usado = linea.match(/(\d+(?:\.\d+)?)% used/)?.[1];
    return usado === undefined ? null : { usado: Math.round(Number(usado)), reinicia: linea.match(/resets (.+?)(?: \(|$)/)?.[1] ?? null };
  };
  const sesion = de(/^\s*current session/i);
  const semana = de(/^\s*current week \(all models\)/i);
  return sesion || semana ? { sesion, semana } : null;
}

function correr(opciones, mensaje, limiteMs) {
  return new Promise((resolver, rechazar) => {
    if (!existsSync(EXE)) return rechazar(new Error("Falta instalar: npm install"));
    /* Una ANTHROPIC_API_KEY en el entorno tiene prioridad y cobraría por API en
       vez de usar el plan. Se quita a propósito. */
    const env = { ...process.env };
    delete env.ANTHROPIC_API_KEY;
    delete env.ANTHROPIC_AUTH_TOKEN;
    const hijo = spawn(
      EXE,
      ["-p", "--output-format", "json", ...opciones],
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
      if (r.is_error) return rechazar(explicar(String(r.result ?? r.subtype)));
      resolver(r);
    });
    hijo.stdin.on("error", () => {});
    hijo.stdin.end(mensaje);
  });
}

/** `espera` marca lo que se arregla solo o iniciando sesión: vale la pena volver a intentarlo más tarde. */
export function explicar(m) {
  const conEspera = (texto) => Object.assign(new Error(texto), { espera: true });
  if (/authenticate|login|oauth|401/i.test(m)) return conEspera("La sesión de Claude venció. En la carpeta agente-reuniones: npm run servidor:claude");
  if (/subscription|billing|payment|credit balance/i.test(m)) return conEspera("El plan de Claude no está activo.");
  if (/\b(usage|session|weekly|hour|opus|sonnet|rate)[\w -]*limit|hit your .*limit|limit reached|429|quota/i.test(m)) return conEspera("Se alcanzó el límite de uso de tu plan de Claude.");
  return new Error(m.slice(0, 250));
}

/** Extrae el objeto JSON de una respuesta, venga o no envuelto en ```. */
export function aJson(texto) {
  const i = texto.indexOf("{");
  const f = texto.lastIndexOf("}");
  if (i < 0 || f <= i) throw new Error("La respuesta no trae JSON.");
  return JSON.parse(texto.slice(i, f + 1));
}
