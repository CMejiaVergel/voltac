/**
 * El enlace que abre WhatsApp con el mensaje ya escrito. Lo manda la persona, no el panel.
 * Los celulares colombianos se guardan casi siempre sin el 57.
 */
export function enlaceWhatsApp(telefono: string | null | undefined, texto: string): string | null {
  const digitos = String(telefono ?? "").replace(/\D/g, "");
  if (digitos.length < 10) return null;
  const numero = digitos.length === 10 && digitos.startsWith("3") ? `57${digitos}` : digitos;
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
}

const digitosDe = (telefono: unknown) => String(telefono ?? "").replace(/\D/g, "");
const correoDe = (correo: unknown) => {
  const limpio = String(correo ?? "").trim().toLowerCase();
  // El formulario de la página guardaba «No dejó correo» cuando faltaba.
  return limpio.includes("@") ? limpio : "";
};

/** Si dos fichas son la misma persona: «+57 300 123 4567» y «3001234567» sí lo son. */
export function mismoContacto(a: { phone?: unknown; email?: unknown }, b: { phone?: unknown; email?: unknown }): boolean {
  const [ta, tb] = [digitosDe(a.phone).slice(-10), digitosDe(b.phone).slice(-10)];
  return (ta.length >= 7 && ta === tb) || (correoDe(a.email) !== "" && correoDe(a.email) === correoDe(b.email));
}
