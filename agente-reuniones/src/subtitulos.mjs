/**
 * Convierte subtítulos que se reescriben solos en trozos estables.
 *
 * Meet, Teams y Zoom enseñan una línea por turno y la van corrigiendo mientras
 * la persona habla: cambian mayúsculas, ponen y quitan puntos, sustituyen
 * palabras. En turnos largos además borran el principio para que quepa. Por eso
 * se compara por palabras y sin puntuación, nunca letra a letra: con letras,
 * un simple «horas.» → «horas extra» parecía otro turno y repetía todo.
 *
 * Los trozos cerrados no vuelven a cambiar, y solo viaja al panel lo que cambió.
 */
const CORTE = 420;
/** Lo último dicho se sigue corrigiendo: no se cierra un trozo tan cerca del final. */
const COLA = 160;

const separar = (t) => t.split(/\s+/).filter(Boolean);
const base = (p) =>
  p
    .toLowerCase()
    .normalize("NFD")
    .replace(/[^\p{L}\p{N}]/gu, "") || p;

/**
 * Empareja las palabras de dos versiones del mismo subtítulo.
 * @returns pares [posición antes, posición ahora], o null si son turnos distintos
 */
export function emparejar(antes, ahora) {
  const a = antes.map(base);
  const b = ahora.map(base);
  const pares = [];
  let ini = 0;
  while (ini < a.length && ini < b.length && a[ini] === b[ini]) pares.push([ini, ini++]);

  // Subsecuencia común más larga de lo que queda tras el principio igual.
  const n = a.length - ini;
  const m = b.length - ini;
  if (n && m) {
    const ancho = m + 1;
    const largo = new Uint16Array((n + 1) * ancho);
    for (let i = n - 1; i >= 0; i--)
      for (let j = m - 1; j >= 0; j--)
        largo[i * ancho + j] =
          a[ini + i] === b[ini + j]
            ? largo[(i + 1) * ancho + j + 1] + 1
            : Math.max(largo[(i + 1) * ancho + j], largo[i * ancho + j + 1]);
    // Ante un empate se salta primero lo antiguo: lo que falta suele ser el principio.
    for (let i = 0, j = 0; i < n && j < m && largo[i * ancho + j]; ) {
      const v = largo[i * ancho + j];
      if (largo[(i + 1) * ancho + j] === v) i++;
      else if (largo[i * ancho + j + 1] === v) j++;
      else pares.push([ini + i++, ini + j++]);
    }
  }
  if (!pares.length) return null;
  // Palabras sueltas como «de» o «que» coinciden siempre: se exige bastante y junto.
  const tramo = pares.at(-1)[0] - pares[0][0] + 1;
  if (pares.length < Math.min(a.length, b.length) * 0.5 || tramo > pares.length * 1.5 + 3) return null;
  return pares;
}

/** Dónde cortar el siguiente trozo, o -1 si todavía no toca. */
function puntoDeCorte(texto) {
  if (texto.length < CORTE + COLA) return -1;
  const zona = texto.slice(0, CORTE);
  const frase = Math.max(zona.lastIndexOf(". "), zona.lastIndexOf("? "), zona.lastIndexOf("! "));
  if (frase > CORTE / 3) return frase + 2;
  const espacio = zona.lastIndexOf(" ");
  return espacio > 0 ? espacio + 1 : CORTE;
}

export class Consolidador {
  /** @param prefijo distingue esta entrada a la llamada de otra anterior tras una caída */
  constructor(prefijo, segundoActual) {
    this.prefijo = prefijo;
    this.segundo = segundoActual;
    this.bloques = new Map();
    this.n = 0;
  }

  /**
   * @param {{id: string, hablante: string, texto: string}[]} vistos lo que hay ahora en pantalla
   * @returns trozos nuevos o cambiados
   */
  recibir(vistos) {
    const cambios = [];
    for (const v of vistos) {
      const ahora = separar(v.texto);
      if (!ahora.length) continue;
      let b = this.bloques.get(v.id);
      if (b && b.hablante === v.hablante && b.visto.join(" ") === ahora.join(" ")) continue;

      if (!b || !this.#continuar(b, v.hablante, ahora)) {
        /* cabeza: palabras sin cerrar que ya se borraron de la pantalla.
           cerradas: cuántas de las visibles pertenecen a trozos ya cerrados. */
        b = { hablante: v.hablante, cabeza: [], visto: ahora, cerradas: 0, clave: this.#clave(), segundo: this.segundo() };
        this.bloques.set(v.id, b);
      }
      b.hablante = v.hablante || b.hablante;

      let resto = [...b.cabeza, ...b.visto.slice(b.cerradas)];
      for (let c; (c = puntoDeCorte(resto.join(" "))) > 0; ) {
        const cuantas = Math.max(1, separar(resto.join(" ").slice(0, c)).length);
        cambios.push(this.#trozo(b, resto.slice(0, cuantas)));
        const deCabeza = Math.min(cuantas, b.cabeza.length);
        b.cabeza = b.cabeza.slice(deCabeza);
        b.cerradas += cuantas - deCabeza;
        b.clave = this.#clave();
        b.segundo = this.segundo();
        resto = resto.slice(cuantas);
      }
      if (resto.length) cambios.push(this.#trozo(b, resto));
    }
    return cambios;
  }

  /** Aplica al bloque lo que ahora muestra la pantalla. Devuelve false si es otro turno. */
  #continuar(b, hablante, ahora) {
    if (b.hablante && hablante && b.hablante !== hablante) return false;
    const pares = emparejar(b.visto, ahora);
    if (!pares) {
      // Las primeras palabras se corrigen enteras a menudo.
      if (b.cerradas || b.cabeza.length || b.visto.join(" ").length >= 25) return false;
      b.visto = ahora;
      return true;
    }
    // Primer tramo firme (tres seguidas): dice cuántas palabras se borraron del principio.
    const firme = pares.find(([i, j], k) => pares[k + 2]?.[0] === i + 2 && pares[k + 2]?.[1] === j + 2) ?? pares[0];
    const borradas = Math.max(0, firme[0] - firme[1]);
    b.cabeza.push(...b.visto.slice(b.cerradas, Math.max(b.cerradas, borradas)));

    if (b.cerradas <= borradas) b.cerradas = 0;
    else {
      // Dónde cae ahora el límite de lo ya cerrado, aunque hayan cambiado palabras antes.
      const previo = pares.findLast(([i]) => i < b.cerradas);
      const siguiente = pares.find(([i]) => i >= b.cerradas)?.[1] ?? ahora.length;
      b.cerradas = Math.min(previo ? previo[1] + b.cerradas - previo[0] : b.cerradas - borradas, siguiente);
    }
    b.visto = ahora;
    return true;
  }

  #clave() {
    return `${this.prefijo}-${++this.n}`;
  }
  #trozo(b, palabras) {
    return { clave: b.clave, hablante: b.hablante || "Sin identificar", texto: palabras.join(" "), segundo: b.segundo };
  }
}
