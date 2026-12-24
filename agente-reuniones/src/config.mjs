import { existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const env = join(RAIZ, ".env");
if (existsSync(env)) process.loadEnvFile(env);

export const DATOS = join(RAIZ, "datos");
/** Carpeta vacía desde la que se llama a Claude: así no lee el proyecto ni su CLAUDE.md. */
export const VACIO = join(DATOS, "vacio");
/** Perfil de Chrome propio del asistente, separado del navegador personal. */
export const PERFIL = join(DATOS, "perfil-chrome");
mkdirSync(VACIO, { recursive: true });

const numero = (v, d) => (Number.isFinite(Number(v)) && v !== "" && v !== undefined ? Number(v) : d);

export const config = {
  panel: (process.env.PANEL_URL ?? "http://localhost:3000").replace(/\/+$/, ""),
  clave: process.env.PANEL_CLAVE ?? "",
  nombre: process.env.BOT_NOMBRE || "Asistente Voltac (transcribe)",
  ics: (process.env.CALENDARIO_ICS ?? "").split(/\s+/).filter(Boolean),
  modeloVivo: process.env.MODELO_VIVO || "haiku",
  modeloActa: process.env.MODELO_ACTA || "sonnet",
  cadaSegundos: Math.max(30, numero(process.env.ANALISIS_CADA_SEGUNDOS, 75)),
  minPalabras: numero(process.env.ANALISIS_MIN_PALABRAS, 60),
  esperaSalaMin: numero(process.env.ESPERA_SALA_MIN, 15),
  /** Con el contador de Meet a la vista se sabe seguro que no queda nadie; sin él, se espera más. */
  soloSeg: numero(process.env.SALIR_SI_SOLO_SEG, 45),
  soloMin: numero(process.env.SALIR_SI_SOLO_MIN, 4),
  calendarioSeg: Math.max(20, numero(process.env.CALENDARIO_CADA_SEGUNDOS, 30)),
};
