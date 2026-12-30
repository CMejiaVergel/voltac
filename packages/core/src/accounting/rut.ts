import { digito, responsabilidades } from "./impuestos";

/** Lo que se saca de un RUT en PDF. Lo que no se encuentra queda vacío y lo completa la persona. */
export interface Rut {
  name: string;
  document_type: "NIT" | "CC";
  document_number: string;
  dv: string;
  persona: "juridica" | "natural";
  responsabilidades: string;
  address: string;
  ciudad: string;
  /** Código DANE de cinco dígitos, el que pide la factura electrónica. */
  municipio: string;
  email: string;
  phone: string;
  ciiu: string;
  /** Lo que conviene mirar antes de guardar. */
  revisar: string[];
}

const titulo = (t: string) => t.toLowerCase().replace(/(^|\s)\p{L}/gu, (l) => l.toUpperCase());

/**
 * Lee el texto de un RUT de la DIAN. Los rótulos vienen todos juntos y los valores después, así
 * que se reconoce cada uno por su forma: el NIT, por su dígito de verificación.
 */
export function leerRut(texto: string): Rut | null {
  if (!/Registro\s+[ÚU]nico\s+Tributario|N[úu]mero de Identificaci[óo]n Tributaria/i.test(texto)) return null;
  const lineas = texto.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const tipo = lineas.findIndex((l) => /^Persona (jur[íi]dica|natural)/i.test(l));
  if (tipo < 0) return null;
  const persona = /jur/i.test(lineas[tipo]) ? "juridica" : "natural";

  let nit = "";
  let dv = "";
  for (let i = tipo - 1; i >= Math.max(0, tipo - 8) && !nit; i--) {
    const n = lineas[i].replace(/\s/g, "");
    if (!/^\d{7,12}$/.test(n)) continue;
    if (digito(n.slice(0, -1)) === Number(n.at(-1))) [nit, dv] = [n.slice(0, -1), n.slice(-1)];
  }
  if (!nit) return null;

  const resto = lineas.slice(tipo + 1);
  const finDatos = resto.findIndex((l) => /^\d{2}\s?-\s?\p{L}/u.test(l));
  const datos = finDatos < 0 ? resto.slice(0, 40) : resto.slice(0, finDatos);
  // El último país es el de la ubicación; en una persona, el primero es el de su cédula.
  const pais = datos.lastIndexOf("COLOMBIA");
  const lugar = datos.slice(pais + 1);
  const departamento = lugar[2]?.match(/^\d{2}$/)?.[0] ?? "";
  const ciudad = lugar[3] ?? "";
  const codigo = lugar[4]?.match(/^\d{3}$/)?.[0] ?? "";
  const email = lugar.find((l) => /^\S+@\S+\.\S+$/.test(l))?.toLowerCase() ?? "";
  const phone = lugar.slice(5).map((l) => l.replace(/\s+/g, " ")).find((l) => /^\d{7,10}( \d{7,10})?$/.test(l))?.split(" ")[0] ?? "";
  const address = lugar[5] && !/@/.test(lugar[5]) ? lugar[5] : "";
  // La actividad principal va primero, pegada a la fecha en que empezó.
  const ciiu = lugar.map((l) => l.replace(/\s/g, "")).find((l) => /^\d{4}(19|20)\d{6}/.test(l))?.slice(0, 4) ?? "";

  const revisar: string[] = [];
  const pegado = pais > 0 ? datos[pais - 1] : "";
  let name = pegado;
  if (persona === "natural") {
    // El nombre viene sin espacios; en la firma suele estar bien escrito.
    const llano = (t: string) => t.replace(/[^\p{L}]/gu, "").toUpperCase();
    const firmado = lineas.find((l) => /\s/.test(l) && llano(l) === llano(pegado));
    if (firmado) name = titulo(firmado);
    else revisar.push("Sepáralo en nombres y apellidos: en el RUT vienen pegados.");
  }
  const codigos = responsabilidades(resto.slice(Math.max(0, finDatos)).filter((l) => /^\d{2}\s?-\s?\p{L}/u.test(l)).map((l) => l.slice(0, 2)).join(","));
  if (!codigos.length) revisar.push("No encontré las responsabilidades: márcalas a mano.");
  if (!email) revisar.push("No trae correo.");
  if (/suspendid|cancelad/i.test(texto)) revisar.push("El documento dice «suspendido» o «cancelado»: revisa el estado del RUT.");

  return {
    name, document_type: persona === "juridica" ? "NIT" : "CC", document_number: nit, dv, persona, responsabilidades: codigos.join(","),
    address, ciudad, municipio: departamento && codigo ? departamento + codigo : "", email, phone, ciiu, revisar,
  };
}
