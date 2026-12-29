/** Lo que corre una sola vez, cuando arranca el servidor: el que envía los correos programados. */
export async function register() {
  // Al construir el sitio también se carga este archivo, y ahí no hay que enviarle nada a nadie.
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build") return;
  const { encender } = await import("@/lib/correos/cola");
  await encender().catch((e) => console.error("[correos] no arrancó", e));
}
