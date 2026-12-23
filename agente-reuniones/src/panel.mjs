import { config } from "./config.mjs";

/** Llama al panel. Lanza con un mensaje legible; quien llama decide si reintenta. */
export async function panel(accion, datos = {}) {
  const r = await fetch(`${config.panel}/api/meetings-agente/${accion}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.clave}` },
    body: JSON.stringify(datos),
    signal: AbortSignal.timeout(20_000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const e = new Error(j.error ?? `El panel respondió ${r.status}`);
    e.status = r.status;
    throw e;
  }
  return j;
}
