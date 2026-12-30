"use client";

import * as React from "react";
import { avisar, mensajeDe } from "../../../../dialogos";
import { verDia } from "../../../../fechas";
import { cn } from "../../../../utils";
import { pedir } from "../../../../pedir";
import { CAMPO, Fallo, Nota, PieFormulario, Ventana } from "../../../../piezas";
import { dinero } from "../../../comun";
import { OpcionesCategoria, useCuentas } from "../../Categoria";
import { SoltarArchivo } from "../../SoltarArchivo";
import type { Banco } from "./Bancos";

interface Linea {
  fecha: string;
  detalle: string;
  valor: number;
  huella: string;
  accion: "esta" | "unir" | "factura" | "crear" | "omitir";
  nota: string;
  account_id?: number | null;
  factura_id?: number;
  movimiento_id?: number;
}
interface Leido {
  lineas: Linea[];
  facturas: { id: number; number: string; type: string; tercero: string | null; saldo: number }[];
}
const TEXTO = { unir: "Es el que ya anoté", factura: "Es el pago de una factura", crear: "Anotarlo", omitir: "No anotarlo" };

/** Subir el extracto del banco y decir qué es cada renglón. Lo que ya estaba no se repite. */
export function Extracto({ banco, alCerrar, alGuardar }: { banco: Banco; alCerrar: () => void; alGuardar: () => void }) {
  const cuentas = useCuentas();
  const [leido, setLeido] = React.useState<Leido | null>(null);
  const [leyendo, setLeyendo] = React.useState(false);
  const [guardando, setGuardando] = React.useState(false);
  const [fallos, setFallos] = React.useState<string[]>([]);
  const [error, setError] = React.useState("");

  const leer = async (archivo: File) => {
    setLeyendo(true);
    setError("");
    const f = new FormData();
    f.append("file", archivo);
    f.append("banco_id", String(banco.id));
    try {
      setLeido(await pedir<Leido>("/api/accounting/extracto", { metodo: "POST", archivo: f }));
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setLeyendo(false);
    }
  };
  const poner = (i: number, c: Partial<Linea>) => setLeido((x) => x && { ...x, lineas: x.lineas.map((l, j) => (j === i ? { ...l, ...c } : l)) });

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leido || guardando) return;
    if (leido.lineas.some((l) => l.accion === "factura" && !l.factura_id)) return setError("Hay renglones de factura sin elegir cuál.");
    setGuardando(true);
    setError("");
    try {
      const r = await pedir("/api/accounting/extracto", { metodo: "PUT", datos: { banco_id: banco.id, lineas: leido.lineas } });
      avisar(`Guardado: ${r.nuevos} nuevos, ${r.pagos} pagos de facturas y ${r.unidos} que ya estaban.`);
      alGuardar();
      if (r.fallos.length) setFallos(r.fallos);
      else alCerrar();
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setGuardando(false);
    }
  };
  const nuevas = leido?.lineas.filter((l) => l.accion !== "esta") ?? [];
  const sinCategoria = nuevas.filter((l) => l.accion === "crear" && !l.account_id).length;

  return (
    <Ventana titulo={`Extracto de ${banco.nombre}`} detalle={leido ? `${leido.lineas.length} movimientos` : undefined} cambios={!!leido && !fallos.length} alCerrar={alCerrar}>
      <form onSubmit={guardar}>
        <div className="pnl-hoja-cuerpo space-y-4 p-6">
          {!leido && (
            <>
              <SoltarArchivo titulo="Suelta aquí el extracto o tócalo para elegirlo" pista="Excel o CSV de cualquier banco, o el PDF de Bancolombia. No se guarda el archivo." acepta=".pdf,.xlsx,.csv" ocupado={leyendo} alElegir={(f) => void leer(f)} />
              <p className="text-sm text-muted-foreground">Después de leerlo te muestro cada movimiento para que confirmes qué es. Nada se guarda antes.</p>
              {error && <Fallo texto={error} />}
            </>
          )}
          {fallos.length > 0 && <Fallo texto={`Estos no se guardaron. ${fallos.join(". ")}`} />}
          {leido && !fallos.length && (
            <>
              {leido.lineas.length > nuevas.length && <Nota>{leido.lineas.length - nuevas.length} ya los habías subido: no se repiten.</Nota>}
              {sinCategoria > 0 && <Nota>{sinCategoria} sin categoría. Se pueden guardar así, pero los informes no sabrán en qué se fue esa plata.</Nota>}
              <ul className="divide-y divide-border border-y border-border">
                {leido.lineas.map((l, i) => l.accion !== "esta" && (
                  <li key={l.huella} className={cn("grid gap-2 py-3 text-sm sm:grid-cols-[1fr_8rem_14rem_14rem] sm:items-center", l.accion === "omitir" && "opacity-50")}>
                    <span className="min-w-0">
                      <span className="block break-words font-medium text-foreground">{l.detalle}</span>
                      <span className="text-xs text-muted-foreground">{verDia(l.fecha)}{l.nota && ` · ${l.nota}`}</span>
                    </span>
                    <span className={cn("font-bold tabular-nums sm:text-right", l.valor > 0 ? "text-green-600" : "text-red-600")}>{l.valor > 0 ? "+" : ""}{dinero(l.valor)}</span>
                    <select aria-label={`Qué es ${l.detalle}`} value={l.accion} onChange={(e) => poner(i, { accion: e.target.value as Linea["accion"] })} className={CAMPO}>
                      {(Object.keys(TEXTO) as (keyof typeof TEXTO)[]).filter((a) => a !== "unir" || l.movimiento_id).map((a) => <option key={a} value={a}>{TEXTO[a]}</option>)}
                    </select>
                    {l.accion === "crear" ? (
                      <select aria-label={`Categoría de ${l.detalle}`} value={l.account_id ?? ""} onChange={(e) => poner(i, { account_id: Number(e.target.value) || null })} className={CAMPO}>
                        <OpcionesCategoria cuentas={cuentas} tipo={l.valor > 0 ? "Ingreso" : "Egreso"} valor={String(l.account_id ?? "")} />
                      </select>
                    ) : l.accion === "factura" ? (
                      <select aria-label={`Factura de ${l.detalle}`} value={l.factura_id ?? ""} onChange={(e) => poner(i, { factura_id: Number(e.target.value) || undefined })} className={CAMPO}>
                        <option value="">Elegir factura…</option>
                        {leido.facturas.filter((f) => (f.type === "emitted") === l.valor > 0).map((f) => <option key={f.id} value={f.id}>{f.number} · {f.tercero ?? "Sin nombre"} · debe {dinero(f.saldo)}</option>)}
                      </select>
                    ) : <span />}
                  </li>
                ))}
              </ul>
              {!nuevas.length && <p className="text-sm text-muted-foreground">No hay nada nuevo en este extracto.</p>}
            </>
          )}
        </div>
        {leido && !fallos.length && nuevas.length > 0 && <PieFormulario guardando={guardando} texto={`Guardar ${nuevas.filter((l) => l.accion !== "omitir").length} movimientos`} error={error} />}
      </form>
    </Ventana>
  );
}
