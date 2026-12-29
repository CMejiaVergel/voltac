/** Lo que corre una sola vez, cuando arranca el servidor: el que envía los correos programados y el que mantiene al día los buzones. */
export async function register() {
  // Al construir el sitio también se carga este archivo, y ahí no hay que enviarle nada a nadie.
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build") return;
  const { encender } = await import("@/lib/correos/cola");
  await encender().catch((e) => console.error("[correos] no arrancó", e));
  const [{ ponerCorreo }, citas] = await Promise.all([import("@voltac/core/panel/correo"), import("@/lib/bandeja/citas")]);
  ponerCorreo({ citas: citas.citasDelCorreo, avisos: citas.avisosDelCorreo, deEmpresa: citas.correosDeEmpresa, mover: citas.moverCitaCorreo, cerrar: citas.cerrarCitaCorreo });
  const { encenderBandeja } = await import("@/lib/bandeja/ciclo");
  await encenderBandeja().catch((e) => console.error("[bandeja] no arrancó", e));
}
