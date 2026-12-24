/**
 * Lo que la persona escribe al final del inicio llega al formulario.
 *
 * Viaja por la memoria de la pestaña y no por la dirección: puede traer nombres
 * de clientes, y las direcciones quedan en historiales y en registros.
 */
const CLAVE = "voltac.pregunta";

export function guardarPregunta(texto: string) {
  try {
    if (texto.trim()) sessionStorage.setItem(CLAVE, texto.trim().slice(0, 1500));
    else sessionStorage.removeItem(CLAVE);
  } catch {
    // Sin memoria de pestaña, la persona lo escribe en el formulario.
  }
}

export function leerPregunta(): string {
  try {
    return sessionStorage.getItem(CLAVE) ?? "";
  } catch {
    return "";
  }
}
