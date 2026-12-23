/**
 * Convierte subtítulos que se reescriben solos en trozos estables.
 *
 * Meet, Teams y Zoom enseñan una línea por turno y la van corrigiendo mientras
 * la persona habla. En turnos largos además borran el principio para que quepa.
 * Aquí se reconstruye el turno completo y se corta en trozos por frases; los
 * trozos cerrados no vuelven a cambiar, y solo viaja al panel lo que cambió.
 */
const CORTE = 420;
/** Lo último dicho se sigue corrigiendo: no se cierra un trozo tan cerca del final. */
const COLA = 160;

/** Une lo que ya se tenía con lo que ahora muestra la pantalla. */
export function unir(antes, ahora) {
  if (!antes) return ahora;
  let igual = 0;
  const tope = Math.min(antes.length, ahora.length);
  while (igual < tope && antes[igual] === ahora[igual]) igual++;
  // Mismo principio: es el mismo texto, crecido o corregido en la cola.
  if (igual >= Math.min(20, tope * 0.6)) return ahora;
  // El principio se borró de la pantalla: se busca dónde encaja lo que queda.
  const ancla = ahora.slice(0, 20);
  if (ancla.length >= 12) {
    const i = antes.lastIndexOf(ancla);
    if (i > 0) return antes.slice(0, i) + ahora;
  }
  return antes.length < 25 ? ahora : null; // null: es otro turno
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
      const texto = v.texto.replace(/\s+/g, " ").trim();
      if (!texto) continue;
      let b = this.bloques.get(v.id);
      if (b && b.visto === texto && b.hablante === v.hablante) continue;

      let completo = b ? unir(b.completo, texto) : texto;
      if (!b || completo === null) {
        b = { hablante: v.hablante, completo: "", cerrado: 0, clave: this.#clave(), segundo: this.segundo() };
        completo = texto;
        this.bloques.set(v.id, b);
      }
      b.visto = texto;
      b.hablante = v.hablante || b.hablante;
      b.completo = completo;

      let resto = completo.slice(b.cerrado);
      for (let c = puntoDeCorte(resto); c > 0; c = puntoDeCorte(resto)) {
        cambios.push(this.#trozo(b, resto.slice(0, c)));
        b.cerrado += c;
        b.clave = this.#clave();
        b.segundo = this.segundo();
        resto = completo.slice(b.cerrado);
      }
      if (resto.trim()) cambios.push(this.#trozo(b, resto));
    }
    return cambios;
  }

  #clave() {
    return `${this.prefijo}-${++this.n}`;
  }
  #trozo(b, texto) {
    return { clave: b.clave, hablante: b.hablante || "Sin identificar", texto: texto.trim(), segundo: b.segundo };
  }
}
