"use client";

import * as React from "react";
import { Loader2, Trash2 } from "lucide-react";
import { avisar, confirmar, mensajeDe } from "../../../../dialogos";
import { hoy, verDia } from "../../../../fechas";
import { pedir } from "../../../../pedir";
import { BotonIcono, CAMPO, Campo, Cargando, Fallo, Ventana } from "../../../../piezas";
import { dinero } from "../../../comun";
import { MOTIVOS_NOTA } from "../../../impuestos";

interface NotaCredito {
  id: number;
  numero: string;
  fecha: string;
  motivo: string;
  detalle: string | null;
  total: number;
}

/** Las notas crédito de una factura: bajan su valor sin borrarla. */
export function Notas({ factura, alCerrar, alCambiar }: { factura: { id: number; number: string; type: string; currency: string; total: number }; alCerrar: () => void; alCambiar: () => void }) {
  const recibida = factura.type === "received";
  const plata = (n: number) => dinero(n, factura.currency);
  const [notas, setNotas] = React.useState<NotaCredito[] | null>(null);
  const [fallo, setFallo] = React.useState("");
  const [guardando, setGuardando] = React.useState(false);
  const [d, setD] = React.useState({ motivo: "2", fecha: hoy(), total: "", detalle: "", numero: "" });
  const poner = (c: Partial<typeof d>) => setD((x) => ({ ...x, ...c }));
  const cargar = React.useCallback(
    () => pedir<{ notas_credito: NotaCredito[] }>(`/api/accounting/invoices/${factura.id}`).then((f) => setNotas(f.notas_credito), (e) => setFallo(mensajeDe(e))),
    [factura.id],
  );
  React.useEffect(() => void cargar(), [cargar]);
  const queda = factura.total - (notas ?? []).reduce((s, n) => s + n.total, 0);

  const crear = async (e: React.FormEvent) => {
    e.preventDefault();
    if (guardando) return;
    setGuardando(true);
    setFallo("");
    try {
      const r = await pedir("/api/accounting/notas", { metodo: "POST", datos: { ...d, invoice_id: factura.id } });
      avisar(r.a_favor ? `Nota ${r.numero} creada. Quedan ${plata(r.a_favor)} a favor ${recibida ? "tuyo" : "del cliente"}.` : `Nota ${r.numero} creada.`);
      poner({ total: "", detalle: "", numero: "" });
      await cargar();
      alCambiar();
    } catch (error) {
      setFallo(mensajeDe(error));
    } finally {
      setGuardando(false);
    }
  };
  const quitar = (n: NotaCredito) =>
    confirmar({
      titulo: `¿Quitar la nota ${n.numero}?`,
      texto: `La factura recupera ${plata(n.total)}. Hazlo solo si fue un error y la nota no se ha enviado.`,
      aceptar: "Quitar la nota",
      peligro: true,
      hacer: async () => {
        await pedir(`/api/accounting/notas?id=${n.id}`, { metodo: "DELETE" });
        avisar("Nota quitada.");
        await cargar();
        alCambiar();
      },
    });

  return (
    <Ventana titulo={`Notas crédito de ${factura.number}`} detalle="Para corregir o devolver una factura que ya salió, sin borrarla." ancho="max-w-lg" alCerrar={alCerrar}>
      <div className="pnl-hoja-cuerpo space-y-5 p-6">
        <p className="text-sm">Valor que le queda a la factura: <strong className="tabular-nums">{plata(queda)}</strong></p>
        {!notas ? !fallo && <Cargando /> : notas.length > 0 && (
          <ul className="divide-y divide-border border-y border-border">
            {notas.map((n) => (
              <li key={n.id} className="flex items-center gap-3 py-2.5 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-foreground">{n.numero} · {plata(n.total)}</p>
                  <p className="text-xs text-muted-foreground">{[verDia(n.fecha), MOTIVOS_NOTA[n.motivo], n.detalle].filter(Boolean).join(" · ")}</p>
                </div>
                <BotonIcono titulo={`Quitar la nota ${n.numero}`} color="text-destructive hover:bg-destructive/10" onClick={() => void quitar(n)}><Trash2 size={16} /></BotonIcono>
              </li>
            ))}
          </ul>
        )}
        {fallo && <Fallo texto={fallo} />}
        {notas && queda > 1 && (
          <form onSubmit={crear} className="grid grid-cols-2 gap-3">
            <Campo rotulo="Motivo" className="col-span-2">
              <select value={d.motivo} onChange={(e) => poner({ motivo: e.target.value })} className={CAMPO}>
                {Object.entries(MOTIVOS_NOTA).map(([id, n]) => <option key={id} value={id}>{n}</option>)}
              </select>
            </Campo>
            <Campo rotulo="Fecha"><input type="date" required value={d.fecha} onChange={(e) => poner({ fecha: e.target.value })} className={CAMPO} /></Campo>
            <Campo rotulo="Valor, con IVA">
              {d.motivo === "2" ? <input disabled value={plata(queda)} className={CAMPO} /> : <input type="number" inputMode="decimal" required min="0" step="any" value={d.total} onChange={(e) => poner({ total: e.target.value })} onWheel={(e) => e.currentTarget.blur()} className={CAMPO} />}
            </Campo>
            {recibida && <Campo rotulo="Número de la nota del proveedor" className="col-span-2"><input required value={d.numero} onChange={(e) => poner({ numero: e.target.value })} className={CAMPO} /></Campo>}
            <Campo rotulo="Detalle" className="col-span-2"><input value={d.detalle} onChange={(e) => poner({ detalle: e.target.value })} placeholder="Qué pasó" className={CAMPO} /></Campo>
            <button type="submit" disabled={guardando} className="col-span-2 flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-60">
              {guardando && <Loader2 size={16} className="animate-spin" />} Crear nota crédito
            </button>
          </form>
        )}
      </div>
    </Ventana>
  );
}
