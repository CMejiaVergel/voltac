import { esDia } from "../fechas";

/** Un renglón del extracto: positivo entró, negativo salió. */
export interface LineaBanco {
  fecha: string;
  detalle: string;
  valor: number;
  saldo: number | null;
}
export interface Extracto {
  lineas: LineaBanco[];
  desde: string;
  hasta: string;
  inicial: number | null;
  final: number | null;
  numero: string;
  /** Falso si los renglones no dan el saldo final que dice el banco. */
  cuadra: boolean | null;
}
const r2 = (n: number) => Math.round(n * 100) / 100;

/** «3,400,000.00», «3.400.000,00», «$ -8.000» o «(8.000)». */
export function aNumero(crudo: string): number | null {
  let t = String(crudo ?? "").replace(/[$\sA-Za-z]/g, "");
  if (!/\d/.test(t)) return null;
  const negativo = /^\(.*\)$/.test(t) || /^-|-$/.test(t);
  t = t.replace(/[()+-]/g, "");
  const [punto, coma] = [t.lastIndexOf("."), t.lastIndexOf(",")];
  const decimal = punto >= 0 && coma >= 0 ? (punto > coma ? "." : ",") : /[.,]\d{1,2}$/.test(t) ? t.at(t.search(/[.,]\d{1,2}$/))! : "";
  const n = Number(decimal ? t.split(decimal === "." ? "," : ".").join("").replace(decimal, ".") : t.replace(/[.,]/g, ""));
  return Number.isFinite(n) ? (negativo ? -n : n) : null;
}

/** El día en AAAA-MM-DD, venga como venga. */
export function aDia(crudo: string, ano?: string): string {
  const t = String(crudo ?? "").trim();
  let m = t.match(/^(\d{4})[-/]?(\d{2})[-/]?(\d{2})/);
  if (m && esDia(`${m[1]}-${m[2]}-${m[3]}`)) return `${m[1]}-${m[2]}-${m[3]}`;
  m = t.match(/^(\d{1,2})[-/](\d{1,2})(?:[-/](\d{2,4}))?/);
  if (m) {
    const a = m[3] ? (m[3].length === 2 ? `20${m[3]}` : m[3]) : ano;
    const d = `${a}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
    return a && esDia(d) ? d : "";
  }
  const d = /[a-z]{3}/i.test(t) ? new Date(t) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toISOString().slice(0, 10) : "";
}

const cierre = (x: Omit<Extracto, "cuadra">): Extracto => ({
  ...x,
  cuadra: x.inicial === null || x.final === null ? null : Math.abs(r2(x.inicial + x.lineas.reduce((s, l) => s + l.valor, 0) - x.final)) < 1,
});

/** El extracto en PDF de Bancolombia: fecha, detalle, valor y saldo pegados en una sola línea. */
export function leerExtractoPDF(texto: string): Extracto | null {
  const rango = texto.match(/DESDE:\s*(\d{4}[/-]\d{2}[/-]\d{2})\s*HASTA:\s*(\d{4}[/-]\d{2}[/-]\d{2})/i);
  if (!rango) return null;
  const [desde, hasta] = [aDia(rango[1]), aDia(rango[2])];
  const lineas = texto.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const cifras = lineas.slice(lineas.findIndex((l) => /^SALDO ANTERIOR/i.test(l))).filter((l) => /^-?[\d,]*\.\d{2}$/.test(l)).slice(0, 4).map((l) => aNumero(l) ?? 0);
  const inicial = cifras.length === 4 ? cifras[0] : null;
  const final = cifras.length === 4 ? cifras[3] : null;

  const hechas: LineaBanco[] = [];
  let saldo = inicial;
  for (const l of lineas) {
    const m = l.match(/^(\d{1,2}\/\d{2})(.+?)(-?[\d,]*\.\d{2})$/);
    if (!m) continue;
    const mes = m[1].split("/")[1];
    // Un extracto de diciembre a enero tiene dos años.
    const fecha = aDia(m[1], mes < desde.slice(5, 7) ? hasta.slice(0, 4) : desde.slice(0, 4));
    // Lo de atrás es el saldo; lo de en medio termina en el valor.
    const cola = l.slice(m[1].length).match(/^(.*?)(-?[\d,]*\.\d{2})(-?[\d,]*\.\d{2})$/);
    if (!cola || !fecha) continue;
    const queda = aNumero(cola[3])!;
    let valor = aNumero(cola[2])!;
    let detalle = cola[1];
    if (saldo !== null) {
      const real = r2(queda - saldo);
      const escrito = Math.abs(real).toLocaleString("en-US", { minimumFractionDigits: 2 });
      const junto = cola[1] + cola[2];
      // Un detalle que termina en número se le pega al valor: el saldo dice dónde cortar.
      if (Math.abs(real - valor) >= 0.01 && junto.endsWith(escrito.replace(/^0/, ""))) {
        valor = real;
        detalle = junto.slice(0, -escrito.replace(/^0/, "").length).replace(/-$/, "");
      }
    }
    hechas.push({ fecha, detalle: detalle.replace(/\s+/g, " ").trim(), valor, saldo: queda });
    saldo = queda;
  }
  if (!hechas.length) return null;
  return cierre({ lineas: hechas, desde, hasta, inicial, final, numero: texto.match(/N[ÚU]MERO\s*:?\s*(\d{6,})/i)?.[1] ?? "" });
}

const sinTildes = (v: string) => v.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** La descarga de movimientos en Excel o CSV de cualquier banco, por los títulos de sus columnas. */
export function leerExtractoTabla(filas: string[][]): Extracto | null {
  const como = { fecha: /fecha|date/, detalle: /descrip|detalle|concepto|transacc|movimiento/, valor: /^(valor|monto|importe|amount)/, entra: /credito|abono|entrada|deposito|consigna/, sale: /debito|cargo|salida|retiro/, saldo: /saldo|balance/ };
  for (let i = 0; i < Math.min(filas.length, 30); i++) {
    const t = filas[i].map(sinTildes);
    const en = Object.fromEntries(Object.entries(como).map(([k, r]) => [k, t.findIndex((x) => r.test(x))])) as Record<keyof typeof como, number>;
    if (en.fecha < 0 || en.detalle < 0 || (en.valor < 0 && en.entra < 0 && en.sale < 0)) continue;
    const lineas: LineaBanco[] = [];
    for (const f of filas.slice(i + 1)) {
      const fecha = aDia(f[en.fecha] ?? "");
      if (!fecha) continue;
      const n = (k: number) => (k < 0 ? null : aNumero(f[k] ?? ""));
      const valor = en.valor >= 0 ? n(en.valor) : Math.abs(n(en.entra) ?? 0) - Math.abs(n(en.sale) ?? 0);
      if (valor) lineas.push({ fecha, detalle: (f[en.detalle] ?? "").replace(/\s+/g, " ").trim() || "Sin detalle", valor: r2(valor), saldo: n(en.saldo) });
    }
    if (!lineas.length) return null;
    const dias = lineas.map((l) => l.fecha).sort();
    return cierre({ lineas, desde: dias[0], hasta: dias.at(-1)!, inicial: null, final: null, numero: "" });
  }
  return null;
}

/** La categoría que casi siempre lleva, por lo que dice el banco. */
const REGLAS: [RegExp, string][] = [
  [/4\s?x\s?1\.?000|gmf|gobierno|comision|cuota (de )?manejo|cobro|iva (cuota|comision)|servicio/i, "5305"],
  [/abono intereses|rendimiento/i, "4210"],
  [/nomina|salario/i, "5105"],
  [/dian|impuesto/i, "2365"],
  [/arriendo|canon/i, "5120"],
  [/energia|acueducto|internet|claro|movistar|tigo|gas /i, "5135"],
];
export const sugerirCuenta = (detalle: string, entra: boolean): string => REGLAS.find(([r, c]) => r.test(detalle.normalize("NFD").replace(/[\u0300-\u036f]/g, "")) && (entra ? c === "4210" : c !== "4210"))?.[1] ?? "";
