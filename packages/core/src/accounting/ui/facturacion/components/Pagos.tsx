"use client";

import * as React from "react";
import { CreditCard, Loader2, Trash2 } from "lucide-react";
import { avisar, confirmar, mensajeDe } from "../../../../dialogos";
import { hoy, verDia } from "../../../../fechas";
import { MEDIOS_PAGO, dinero } from "../../../comun";
import { pedir } from "../../../../pedir";
import { BotonIcono, CAMPO, Campo, Cargando, Fallo, Ventana } from "../../../../piezas";

export interface FacturaPagos {
  id: number;
  number: string;
  type: string;
  currency: string;
  total: number;
  retenido?: number | null;
  notas?: number | null;
  balance: number;
  status: string;
  third_party_name: string | null;
}

interface Pago {
  id: number;
  date: string;
  amount: number;
  /** Retenciones: cubren la factura, pero no llegaron al banco. */
  withheld: number | null;
  method: string;
  reference: string | null;
}

/** Los pagos de una factura: los que hay, lo que falta y registrar uno nuevo. */
export function Pagos({ factura, alCerrar, alCambiar }: { factura: FacturaPagos; alCerrar: () => void; alCambiar: () => void }) {
  const ruta = `/api/accounting/invoices/${factura.id}/pay`;
  const plata = (n: number) => dinero(n, factura.currency);
  const emitida = factura.type === "emitted";

  const [pagos, setPagos] = React.useState<Pago[] | null>(null);
  const [fallo, setFallo] = React.useState("");
  const [guardando, setGuardando] = React.useState(false);
  const [datos, setDatos] = React.useState({ amount: String(factura.balance || ""), withheld: "", date: hoy(), method: MEDIOS_PAGO[0], reference: "", banco_id: "", trm: "", movimiento_id: "" });
  const [bancos, setBancos] = React.useState<{ id: number; nombre: string; activa: number }[]>([]);
  const [saldo, setSaldo] = React.useState(factura.balance);
  /** Lo que ya está en Caja y bancos por ese valor y sin factura: quizá es este mismo pago. */
  const [parecidos, setParecidos] = React.useState<{ id: number; date: string; description: string }[]>([]);
  const poner = (cambio: Partial<typeof datos>) => setDatos((d) => ({ ...d, ...cambio }));

  const cargar = React.useCallback(() => pedir<Pago[]>(ruta).then(setPagos, (e) => setFallo(mensajeDe(e))), [ruta]);
  React.useEffect(() => void cargar(), [cargar]);
  React.useEffect(() => {
    pedir("/api/accounting/bancos").then((b) => {
      const activas = b.filter((x: { activa: number }) => x.activa);
      setBancos(activas);
      setDatos((d) => ({ ...d, banco_id: d.banco_id || String(activas[0]?.id ?? "") }));
    }, () => {});
  }, []);
  const monto = Number(datos.amount);
  React.useEffect(() => {
    if (!(monto > 0)) return setParecidos([]);
    const espera = setTimeout(() => {
      pedir("/api/accounting/transactions").then(
        (m) => setParecidos(m.filter((x: { type: string; amount: number; status: string; reference_type: string | null }) => x.type === (emitida ? "Ingreso" : "Egreso") && x.status === "Completado" && !x.reference_type && Math.abs(x.amount - monto) <= 1).slice(0, 5)),
        () => {},
      );
    }, 400);
    return () => clearTimeout(espera);
  }, [monto, emitida]);

  const cubre = (p: Pago) => p.amount + (p.withheld || 0);
  const pagado = (pagos ?? []).reduce((a, p) => a + cubre(p), 0);

  /* Lo normal es que paguen todo el saldo menos lo que retienen: se resta solo. */
  const retener = (withheld: string) => {
    const completo = Math.abs(Number(datos.amount) + Number(datos.withheld) - saldo) < 0.01;
    poner({ withheld, ...(completo ? { amount: String(Math.max(0, Math.round((saldo - Number(withheld)) * 100) / 100)) } : {}) });
  };

  const registrar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (guardando) return;
    setGuardando(true);
    setFallo("");
    try {
      const r = await pedir(ruta, { metodo: "POST", datos: { ...datos, amount: Number(datos.amount), withheld: Number(datos.withheld) } });
      setSaldo(r.balance);
      avisar(r.balance > 0 ? `Pago registrado. Faltan ${plata(r.balance)}.` : `Pago registrado. ${factura.number} quedó pagada.`);
      await cargar();
      poner({ amount: r.balance ? String(r.balance) : "", withheld: "", reference: "", movimiento_id: "" });
      alCambiar();
    } catch (error) {
      setFallo(mensajeDe(error));
    } finally {
      setGuardando(false);
    }
  };

  const quitar = (p: Pago) =>
    confirmar({
      titulo: `¿Quitar el pago de ${plata(cubre(p))}?`,
      texto: `La factura vuelve a deber ese valor y se anula el ${emitida ? "ingreso" : "egreso"} que había dejado.`,
      aceptar: "Quitar el pago",
      peligro: true,
      hacer: async () => {
        const r = await pedir(`${ruta}?pago=${p.id}`, { metodo: "DELETE" });
        setSaldo(r.balance);
        avisar("Pago quitado.");
        poner({ amount: String(r.balance), withheld: "" });
        await cargar();
        alCambiar();
      },
    });

  return (
    <Ventana titulo={`Pagos de ${factura.number}`} detalle={factura.third_party_name} ancho="max-w-lg" alCerrar={alCerrar}>
      <div className="pnl-hoja-cuerpo space-y-6 p-6">
        <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
          {[
            ["Total", factura.total],
            ...(factura.retenido ? [["Retenciones", factura.retenido]] : []),
            ...(factura.notas ? [["Notas crédito", factura.notas]] : []),
            [emitida ? "Cobrado" : "Pagado", pagado],
            ["Saldo", saldo],
          ].map(([rotulo, valor]) => (
            <div key={rotulo}>
              <dt className="text-muted-foreground">{rotulo}</dt>
              <dd className="font-bold tabular-nums text-foreground">{plata(Number(valor))}</dd>
            </div>
          ))}
        </dl>

        {!pagos ? (
          !fallo && <Cargando />
        ) : pagos.length > 0 ? (
          <ul className="divide-y divide-border border-y border-border">
            {pagos.map((p) => (
              <li key={p.id} className="flex items-center gap-3 py-2.5 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-foreground">{plata(cubre(p))}</p>
                  <p className="text-xs text-muted-foreground">{[verDia(p.date), p.method, p.reference].filter(Boolean).join(" · ")}</p>
                  {!!p.withheld && <p className="text-xs text-muted-foreground">{plata(p.amount)} recibidos y {plata(p.withheld)} en retenciones</p>}
                </div>
                <BotonIcono titulo={`Quitar el pago de ${plata(cubre(p))}`} color="text-destructive hover:bg-destructive/10 min-h-11 min-w-11 grid place-items-center" onClick={() => void quitar(p)}>
                  <Trash2 size={16} />
                </BotonIcono>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Todavía no tiene pagos.</p>
        )}

        {fallo && <Fallo texto={fallo} reintentar={pagos ? undefined : () => { setFallo(""); void cargar(); }} />}

        {pagos && saldo > 0 && (
          <form onSubmit={registrar} className="space-y-4">
            <h4 className="font-semibold text-foreground">{emitida ? "Registrar un pago recibido" : "Registrar un pago hecho"}</h4>
            <div className="grid grid-cols-2 gap-3">
              <Campo rotulo={emitida ? "Valor recibido *" : "Valor pagado *"}>
                <input type="number" inputMode="decimal" step="any" min="0" required value={datos.amount} onChange={(e) => poner({ amount: e.target.value })} onWheel={(e) => e.currentTarget.blur()} className={CAMPO} />
              </Campo>
              <Campo rotulo="Fecha *">
                <input type="date" required value={datos.date} onChange={(e) => poner({ date: e.target.value })} className={CAMPO} />
              </Campo>
              {/* Si la factura ya las trae, el saldo viene descontado. */}
              {!factura.retenido && <Campo rotulo="Retenciones">
                <input type="number" inputMode="decimal" step="any" min="0" placeholder="0" value={datos.withheld} onChange={(e) => retener(e.target.value)} onWheel={(e) => e.currentTarget.blur()} className={CAMPO} />
              </Campo>}
              <Campo rotulo={emitida ? "Entró a" : "Salió de"}>
                <select value={datos.banco_id} onChange={(e) => poner({ banco_id: e.target.value })} className={CAMPO}>
                  {bancos.map((b) => <option key={b.id} value={b.id}>{b.nombre}</option>)}
                </select>
              </Campo>
              {factura.currency !== "COP" && (
                <Campo rotulo={`Pesos por cada ${factura.currency}`}>
                  <input type="number" inputMode="decimal" step="any" min="0" value={datos.trm} onChange={(e) => poner({ trm: e.target.value })} onWheel={(e) => e.currentTarget.blur()} className={CAMPO} />
                </Campo>
              )}
              <Campo rotulo="Medio de pago">
                <select value={datos.method} onChange={(e) => poner({ method: e.target.value })} className={CAMPO}>
                  {MEDIOS_PAGO.map((m) => <option key={m}>{m}</option>)}
                </select>
              </Campo>
              <Campo rotulo="Referencia" className="col-span-2">
                <input value={datos.reference} onChange={(e) => poner({ reference: e.target.value })} placeholder="N.º de comprobante" className={CAMPO} />
              </Campo>
            </div>
            {Number(datos.withheld) > 0 && (
              <p className="text-xs text-muted-foreground">
                Las retenciones cubren la factura, pero no se suman a los {emitida ? "ingresos: es plata que el cliente le pagó a la DIAN por ti." : "egresos: se las pagas tú a la DIAN."}
              </p>
            )}
            {parecidos.length > 0 && (
              <Campo rotulo="¿Ya lo tienes en Caja y bancos?">
                <select value={datos.movimiento_id} onChange={(e) => poner({ movimiento_id: e.target.value })} className={CAMPO}>
                  <option value="">No, es otro: anotarlo</option>
                  {parecidos.map((m) => <option key={m.id} value={m.id}>Sí: {verDia(m.date)}, {m.description}</option>)}
                </select>
              </Campo>
            )}
            <p className="text-xs text-muted-foreground">Queda anotado solo en Caja y bancos.</p>
            <button type="submit" disabled={guardando || !(Number(datos.amount) + Number(datos.withheld) > 0)} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-green-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-green-700 disabled:opacity-60">
              {guardando ? <Loader2 size={16} className="animate-spin" /> : <CreditCard size={16} />} Registrar pago
            </button>
          </form>
        )}
      </div>
    </Ventana>
  );
}
