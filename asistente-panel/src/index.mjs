import { setTimeout as esperar } from "node:timers/promises";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { armarMensaje, responder } from "./claude.mjs";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
// En el servidor comparte la instalación, la sesión y la clave del agente de reuniones.
const AGENTE = process.env.AGENTE_REUNIONES ?? join(RAIZ, "..", "agente-reuniones");
if (existsSync(join(AGENTE, ".env"))) process.loadEnvFile(join(AGENTE, ".env"));
const PANEL = (process.env.PANEL_INTERNO ?? process.env.PANEL_URL ?? "http://localhost:3000").replace(/\/+$/, "");
const CLAVE = process.env.PANEL_CLAVE ?? "";
const EXE = join(AGENTE, "node_modules", "@anthropic-ai", "claude-code", "bin", "claude.exe");
const { leerCuota } = await import(pathToFileURL(join(AGENTE, "src", "claude.mjs")).href);

async function llamar(accion, datos = {}) {
  const r = await fetch(`${PANEL}/api/asistente-agente/${accion}`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${CLAVE}` }, body: JSON.stringify(datos), signal: AbortSignal.timeout(40_000) });
  if (!r.ok) throw new Error(`El panel respondió ${r.status} a ${accion}`);
  return r.json();
}
const ahora = () => new Date().toLocaleString("es-CO", { timeZone: "America/Bogota", weekday: "long", year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" });

async function atender(t, dice) {
  let ultimo = { texto: "", pasos: [] };
  let mandado = "";
  const r = responder({ exe: EXE, panel: PANEL, llave: t.llave, modelo: t.modelo, mensaje: armarMensaje({ ...t, ahora: ahora() }), alAvanzar: (a) => (ultimo = { texto: a.texto, pasos: a.pasos.map((p) => dice[p] ?? "Consultando") }) });
  // Cuenta cómo va aunque no haya nada nuevo: es también la señal de que sigue vivo.
  let vueltas = 0;
  const reloj = setInterval(async () => {
    const firma = `${ultimo.texto.length}-${ultimo.pasos.length}`;
    if (firma === mandado && ++vueltas % 12) return;
    mandado = firma;
    const x = await llamar("avance", { id: t.id, respuesta: ultimo.texto, pasos: ultimo.pasos }).catch(() => null);
    if (x && !x.sigue) r.parar();
  }, 700);
  try {
    const f = await r.promesa;
    clearInterval(reloj);
    await llamar("avance", { id: t.id, respuesta: ultimo.texto, pasos: ultimo.pasos });
    await llamar("fin", { id: t.id, respuesta: ultimo.texto.trim() || f.texto, entrada: f.entrada, salida: f.salida });
  } catch (e) {
    clearInterval(reloj);
    console.error("[asistente]", e.message);
    await llamar("fin", { id: t.id, error: e.message }).catch(() => {});
  }
  const cuota = await leerCuota().catch(() => null);
  if (cuota) await llamar("cuota", cuota).catch(() => {});
}

if (!CLAVE) {
  console.error("Falta PANEL_CLAVE.");
  process.exit(1);
}
console.log("Asistente del panel en marcha:", PANEL);
for (;;) {
  try {
    const { turno, dice } = await llamar("tomar");
    if (turno) await atender(turno, dice);
  } catch (e) {
    console.error("[asistente]", e.message);
    await esperar(5000);
  }
}
