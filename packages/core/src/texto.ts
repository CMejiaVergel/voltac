/** Aparte de `piezas`: esto también lo usa el servidor, y lo que vive en un módulo del navegador no se puede llamar desde allá. */

/** Sin tildes ni mayúsculas: «bogota» encuentra «Bogotá». */
export const llano = (texto: unknown) =>
  String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/** «1 lead», «3 leads». */
export const cuantos = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

export const contiene = (busca: string, ...donde: unknown[]) => donde.some((d) => llano(d).includes(llano(busca.trim())));
