import { enCalma } from "./calma";

/**
 * Cuándo se abre y cuándo se suelta el lienzo de una escena.
 *
 * Abrir un contexto y subir una foto le quita décimas de segundo a la gráfica.
 * Por eso se hace antes, en una pausa, cuando la escena está a pocas pantallas.
 * Si la persona no paró nunca, se abre al acercarse. Al pasar de largo se suelta.
 */
const ANTES = 4;
const DESPUES = -1.2;

export interface Vida {
  /** Pantallas que faltan para ver la escena; negativo si ya quedó atrás. */
  seguir: (falta: number) => void;
  terminar: () => void;
}

/** `abrir` devuelve cómo cerrar, o nada si por el camino dejó de hacer falta. */
export function vidaDeLienzo(abrir: (sirve: () => boolean) => Promise<(() => void) | undefined>): Vida {
  let cerrar: (() => void) | undefined;
  let ocupado = false;
  let fuera = false;
  let falta = Infinity;
  let olvidar = () => {};
  const sirve = () => !fuera && falta < ANTES + 0.5 && falta > DESPUES;

  const iniciar = async () => {
    olvidar();
    if (ocupado || cerrar || !sirve()) return;
    ocupado = true;
    try {
      const alCerrar = await abrir(sirve);
      if (sirve()) cerrar = alCerrar;
      else alCerrar?.();
    } catch (e) {
      // Se queda la foto normal. En desarrollo conviene saber por qué.
      fuera = true;
      if (process.env.NODE_ENV !== "production") console.warn("Escena sin animar:", e);
    } finally {
      ocupado = false;
    }
  };

  return {
    seguir: (nueva) => {
      falta = nueva;
      if (cerrar && !sirve()) {
        cerrar();
        cerrar = undefined;
      }
      if (cerrar || ocupado || !sirve()) return;
      if (falta < 1) void iniciar();
      else olvidar = enCalma(iniciar);
    },
    terminar: () => {
      fuera = true;
      olvidar();
      cerrar?.();
      cerrar = undefined;
    },
  };
}
