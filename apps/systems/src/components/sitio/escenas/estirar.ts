/**
 * Cuánto hay que estirar un nombre en Archivo (peso 700) para que llene justo un
 * ancho. Con esto el cartel de sectores sale exacto desde el HTML: la página no
 * tiene que medir ni reacomodar nada, y sirve para cualquier nombre nuevo.
 *
 * Medidas de la letra en milésimas de em, al 62 %, al 100 % y al 125 % de ancho.
 */
const ABC = " ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789,.-/&+";
const ANCHOS = [62, 100, 125] as const;
const AVANCES: Record<(typeof ANCHOS)[number], number[]> = {
  62: [
    122, 478, 471, 499, 499, 446, 390, 524, 498, 229, 407, 495, 397, 657, 502, 535, 463, 535, 489, 443, 445, 490, 460, 684, 477, 479, 455,
    413, 410, 390, 410, 405, 239, 385, 405, 201, 199, 403, 200, 611, 406, 408, 410, 410, 258, 360, 244, 406, 357, 562, 392, 354, 357,
    414, 355, 411, 413, 400, 419, 414, 368, 403, 414, 205, 205, 240, 266, 511, 495,
  ],
  100: [
    196, 724, 722, 733, 739, 683, 622, 802, 754, 301, 603, 725, 591, 872, 754, 793, 681, 793, 730, 679, 641, 748, 694, 964, 706, 699, 653,
    580, 608, 573, 608, 584, 313, 607, 602, 267, 264, 570, 267, 891, 602, 613, 608, 608, 380, 556, 342, 601, 547, 798, 572, 547, 519,
    595, 596, 596, 596, 597, 595, 596, 596, 596, 595, 307, 307, 333, 300, 764, 641,
  ],
  125: [
    313, 918, 903, 944, 934, 865, 793, 1013, 975, 357, 713, 925, 730, 1126, 974, 1016, 858, 1016, 925, 857, 828, 954, 880, 1200, 924, 884, 843,
    754, 743, 743, 743, 759, 424, 744, 732, 294, 292, 705, 294, 1142, 732, 760, 743, 743, 455, 684, 470, 732, 674, 1014, 716, 674, 643,
    769, 683, 765, 772, 754, 772, 774, 705, 786, 774, 327, 327, 416, 307, 955, 727,
  ],
};
/** Mayúsculas que se acercan a la letra que sigue. */
const PARES: [RegExp, number, number, number][] = [
  [/T[aeo]/g, -60, -80, -100],
  [/T[runl]/g, -40, -70, -70],
  [/[VW][aeo]/g, -30, -52, -62],
  [/Y[aeo]/g, -80, -102, -144],
  [/F[aeo]/g, -20, -32, -38],
  [/P[aeo]/g, -10, -12, -16],
  [/K[aeou]/g, -18, -40, -58],
  [/r /g, -20, -20, -20],
];

function medir(texto: string, i: number): number {
  const base = texto.normalize("NFD").replace(/\p{M}/gu, "");
  const tabla = AVANCES[ANCHOS[i]];
  let suma = 0;
  for (const c of base) suma += tabla[ABC.indexOf(c)] ?? tabla[ABC.indexOf("n")];
  for (const [par, ...k] of PARES) suma += (base.match(par)?.length ?? 0) * k[i];
  return suma / 1000;
}

/**
 * @param lleno Ancho que debe ocupar el texto, en em.
 * @param aire Separación entre letras, en em.
 * @returns El ancho de la letra en % y cuánto agrandarla si ni estirada alcanza.
 */
export function estirar(texto: string, lleno: number, aire: number): { ancho: number; tamano: number } {
  const w = ANCHOS.map((_, i) => medir(texto, i) + aire * [...texto].length);
  if (lleno >= w[2]) return { ancho: 125, tamano: lleno / w[2] };
  if (lleno <= w[0]) return { ancho: 62, tamano: lleno / w[0] };
  const k = lleno > w[1] ? 1 : 0;
  const parte = (lleno - w[k]) / (w[k + 1] - w[k]);
  return { ancho: ANCHOS[k] + parte * (ANCHOS[k + 1] - ANCHOS[k]), tamano: 1 };
}
