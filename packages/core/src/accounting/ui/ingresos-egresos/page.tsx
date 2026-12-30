"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeftRight, Check, Download, Edit, FileText, RotateCcw, Trash2, TrendingDown, TrendingUp } from "lucide-react";
import { avisar, confirmar, mensajeDe, preguntar } from "../../../dialogos";
import { hoy, verDia } from "../../../fechas";
import { cn } from "../../../utils";
import { DE_UN_PAGO, dinero, sumar } from "../../comun";
import { Periodo, rangoDe, type IdPeriodo, type Rango } from "../Periodo";
import { pedir } from "../../../pedir";
import { BotonIcono, Buscador, Fallo, contiene } from "../../../piezas";
import { Bancos, type Banco } from "./components/Bancos";
import { Extracto } from "./components/Extracto";
import { TransactionModal, type AbrirMovimiento, type Movimiento, type TipoMovimiento } from "./components/TransactionModal";

const RUTA = "/api/accounting/transactions";
const COLOR: Record<string, string> = {
  Completado: "bg-green-100 text-green-700",
  Pendiente: "bg-amber-100 text-amber-700",
  Anulado: "bg-gray-100 text-gray-600",
};
const signo = (t: Movimiento) => (t.type === "Ingreso" ? t.amount : t.type === "Egreso" ? -t.amount : 0);
const ASPECTO = {
  Ingreso: { color: "bg-green-100 text-green-700", icono: TrendingUp },
  Egreso: { color: "bg-red-100 text-red-700", icono: TrendingDown },
  Traslado: { color: "bg-gray-100 text-gray-700", icono: ArrowLeftRight },
};

export default function IngresosEgresosPage() {
  const [movimientos, setMovimientos] = React.useState<Movimiento[] | null>(null);
  const [fallo, setFallo] = React.useState("");
  const [periodo, setPeriodo] = React.useState<IdPeriodo>("mes");
  const [rango, setRango] = React.useState<Rango>(() => rangoDe("mes"));
  const [tipo, setTipo] = React.useState<"" | TipoMovimiento>("");
  const [estado, setEstado] = React.useState("");
  const [busca, setBusca] = React.useState("");
  const [abrir, setAbrir] = React.useState<AbrirMovimiento | null>(null);
  const [bancos, setBancos] = React.useState<Banco[]>([]);
  const [banco, setBanco] = React.useState(0);
  const [extracto, setExtracto] = React.useState<Banco | null>(null);
  /** Se llegó desde un informe a ver uno solo. */
  const [solo, setSolo] = React.useState(0);
  const [ocupado, setOcupado] = React.useState<number | null>(null);

  const cargar = React.useCallback(async () => {
    setFallo("");
    try {
      void pedir<Banco[]>("/api/accounting/bancos").then(setBancos, () => {});
      const { desde, hasta } = rango;
      setMovimientos(await pedir<Movimiento[]>(`${RUTA}?${new URLSearchParams({ desde, hasta })}`));
    } catch (e) {
      setFallo(mensajeDe(e));
    }
  }, [rango]);
  React.useEffect(() => void cargar(), [cargar]);

  /* Desde el resumen se llega a registrar algo; desde el calendario, a lo que quedó pendiente. */
  React.useEffect(() => {
    const donde = new URLSearchParams(window.location.search);
    if (donde.get("estado") || donde.get("movimiento")) {
      setEstado(donde.get("estado") ?? "");
      setSolo(Number(donde.get("movimiento")) || 0);
      setPeriodo("todo");
      setRango(rangoDe("todo"));
    }
    const nuevo = donde.get("nuevo");
    if (nuevo === "Ingreso" || nuevo === "Egreso" || nuevo === "Traslado") setAbrir({ tipo: nuevo });
    if (window.location.search) window.history.replaceState(null, "", window.location.pathname);
  }, []);

  const cambiar = async (m: Movimiento, datos: Partial<Movimiento>, dicho: string) => {
    setOcupado(m.id);
    try {
      await pedir(`${RUTA}/${m.id}`, { metodo: "PUT", datos });
      avisar(dicho);
      await cargar();
    } catch (e) {
      avisar(mensajeDe(e), "mal");
    } finally {
      setOcupado(null);
    }
  };

  const completar = (m: Movimiento) =>
    preguntar({
      titulo: m.type === "Ingreso" ? "¿Ya te pagaron?" : "¿Ya lo pagaste?",
      texto: `${m.description}: ${dinero(m.amount, m.currency)}.`,
      aceptar: "Marcar completado",
      campo: { etiqueta: "¿Qué día fue?", tipo: "date", valor: hoy() },
      hacer: async (date) => {
        await pedir(`${RUTA}/${m.id}`, { metodo: "PUT", datos: { status: "Completado", date } });
        avisar("Movimiento completado.");
        await cargar();
      },
    });

  const anular = (m: Movimiento) =>
    confirmar({
      titulo: `¿Anular este ${m.type.toLowerCase()}?`,
      texto: `${m.description}: ${dinero(m.amount, m.currency)}. Deja de contar en los totales y se puede recuperar filtrando por «Anulado».`,
      aceptar: "Anular",
      peligro: true,
      hacer: async () => {
        await pedir(`${RUTA}/${m.id}`, { metodo: "DELETE" });
        avisar(`${m.type} anulado.`);
        await cargar();
      },
    });

  const halladas = (movimientos ?? []).filter(
    (m) =>
      (!solo || m.id === solo) &&
      (!tipo || m.type === tipo) &&
      (!banco || m.banco_id === banco || m.banco_destino === banco) &&
      (estado ? m.status === estado : m.status !== "Anulado") &&
      contiene(busca, m.description, m.account_name, m.banco, m.payment_method, m.notes, m.invoice_number),
  );
  const hechos = halladas.filter((m) => m.status === "Completado");
  const de = (filas: Movimiento[], t: TipoMovimiento) => filas.filter((m) => m.type === t);
  const pendientes = halladas.filter((m) => m.status === "Pendiente");
  const neto = hechos.reduce((a, m) => a + signo(m), 0);

  return (
    <div className="space-y-6">
      <div className="pnl-encabezado flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold text-secondary">Caja y bancos</h2>
          <p className="mt-1 text-sm text-muted-foreground">Cuánto hay en cada cuenta, qué entró y qué salió. Los pagos de facturas llegan solos.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href={`/api/accounting/export?${new URLSearchParams({ entity: "transactions", type: tipo, ...rango })}`}
            download
            className="flex items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-secondary/5"
          >
            <Download size={16} /> Exportar
          </a>
          <button type="button" onClick={() => setAbrir({ tipo: "Traslado" })} className="flex items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-secondary/5">
            <ArrowLeftRight size={16} /> Traslado
          </button>
          <button type="button" onClick={() => setAbrir({ tipo: "Egreso" })} className="flex items-center gap-2 rounded-lg bg-red-500 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-red-600">
            <TrendingDown size={16} /> Egreso
          </button>
          <button type="button" onClick={() => setAbrir({ tipo: "Ingreso" })} className="flex items-center gap-2 rounded-lg bg-green-500 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-green-600">
            <TrendingUp size={16} /> Ingreso
          </button>
        </div>
      </div>

      <Bancos bancos={bancos} elegido={banco} alElegir={setBanco} alCambiar={() => void cargar()} alSubir={setExtracto} />
      {solo > 0 && (
        <p className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">Estás viendo un solo movimiento. <button type="button" onClick={() => setSolo(0)} className="font-semibold text-primary underline underline-offset-4">Ver todos</button></p>
      )}

      <div className="pnl-cifras grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { rotulo: "Entró", valor: sumar(de(hechos, "Ingreso"), (m) => m.amount), color: "text-green-600" },
          { rotulo: "Salió", valor: sumar(de(hechos, "Egreso"), (m) => m.amount), color: "text-red-600" },
          { rotulo: "Quedó", valor: sumar(hechos, signo), color: neto < 0 ? "text-red-600" : "text-foreground" },
          {
            rotulo: "Pendiente",
            valor: pendientes.length ? `${pendientes.length} por completar` : "Nada",
            color: pendientes.length ? "text-amber-600" : "text-foreground",
            nota: [
              de(pendientes, "Ingreso").length && `Entran ${sumar(de(pendientes, "Ingreso"), (m) => m.amount)}`,
              de(pendientes, "Egreso").length && `Salen ${sumar(de(pendientes, "Egreso"), (m) => m.amount)}`,
            ].filter(Boolean).join(" · "),
          },
        ].map((k) => (
          <div key={k.rotulo} className="rounded-xl border border-border bg-background p-4 shadow-sm">
            <p className="text-xs font-medium text-muted-foreground">{k.rotulo}</p>
            <p className={cn("mt-1 text-lg font-bold", k.color)}>{movimientos ? k.valor : "…"}</p>
            {k.nota && <p className="mt-0.5 text-xs text-muted-foreground">{k.nota}</p>}
          </div>
        ))}
      </div>

      <div className="space-y-3">
        <div className="pnl-segmentos flex gap-2">
          {([["", "Todos"], ["Ingreso", "Ingresos"], ["Egreso", "Egresos"], ["Traslado", "Traslados"]] as const).map(([t, texto]) => (
            <button key={t} type="button" aria-pressed={tipo === t} onClick={() => setTipo(t)} className={cn("rounded-lg border px-3 py-2 text-sm font-medium transition-colors", tipo === t ? "border-secondary bg-secondary text-white" : "border-border text-muted-foreground hover:bg-secondary/5")}>
              {texto}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
          <div className="col-span-2 sm:flex-1"><Buscador valor={busca} alCambiar={setBusca} pista="Buscar por concepto, categoría o factura" /></div>
          <Periodo id={periodo} rango={rango} alCambiar={(id, r) => { setPeriodo(id); setRango(r); }} />
          <select aria-label="Filtrar por estado" value={estado} onChange={(e) => setEstado(e.target.value)} className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground">
            <option value="">Todos los vigentes</option>
            {Object.keys(COLOR).map((e) => <option key={e}>{e}</option>)}
          </select>
        </div>
      </div>

      {fallo && <Fallo texto={fallo} reintentar={() => void cargar()} />}

      <div className="pnl-marco overflow-hidden rounded-xl border border-border bg-background shadow-sm">
        <table className="pnl-tabla w-full text-sm">
          <thead className="border-b border-border bg-secondary/5 text-xs font-medium text-muted-foreground">
            <tr>
              <th className="px-4 py-3 text-left">Tipo</th>
              <th className="px-4 py-3 text-left">Fecha</th>
              <th className="px-4 py-3 text-left">Concepto</th>
              <th className="px-4 py-3 text-left">Categoría</th>
              <th className="px-4 py-3 text-left">Cuenta</th>
              <th className="px-4 py-3 text-right">Valor</th>
              <th className="px-4 py-3 text-center">Estado</th>
              <th className="px-4 py-3 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {!movimientos ? (
              <tr><td colSpan={8} className="px-4 py-6 text-center text-muted-foreground">{fallo ? "—" : "Cargando movimientos…"}</td></tr>
            ) : (
              halladas.length === 0 && (
                <tr><td colSpan={8} className="px-4 py-6 text-center text-muted-foreground">{busca || estado || tipo ? "Ningún movimiento coincide." : "No hay movimientos en este periodo."}</td></tr>
              )
            )}
            {halladas.map((m) => {
              const { color, icono: Icono } = ASPECTO[m.type];
              const dePago = m.reference_type === DE_UN_PAGO;
              return (
                <tr key={m.id} className="border-b border-border transition-colors hover:bg-secondary/5">
                  <td data-rol="clave" className="px-4 py-3">
                    <span className={cn("flex w-fit items-center gap-1.5 rounded-full px-2 py-1 text-xs font-medium", color)}>
                      <Icono size={12} /> {m.type}
                    </span>
                  </td>
                  <td data-t="Fecha" className="whitespace-nowrap px-4 py-3 text-muted-foreground">{verDia(m.date)}</td>
                  <td data-rol="titulo" className="px-4 py-3 font-medium text-foreground">
                    {m.description}
                    {m.notes && <span className="block text-xs font-normal text-muted-foreground">{m.notes}</span>}
                  </td>
                  <td data-t="Categoría" className="px-4 py-3 text-muted-foreground sm:min-w-[11rem]">{m.type === "Traslado" ? "—" : (m.account_name ?? <span className="text-amber-700">Sin categoría</span>)}</td>
                  <td data-t="Cuenta" className="px-4 py-3 text-muted-foreground">{m.type === "Traslado" ? `${m.banco} a ${m.banco_a}` : (m.banco ?? (m.payment_method || "—"))}</td>
                  <td data-rol="valor" className={cn("whitespace-nowrap px-4 py-3 text-right font-bold", m.type === "Ingreso" ? "text-green-600" : m.type === "Egreso" ? "text-red-600" : "text-foreground")}>
                    {m.type === "Egreso" ? "-" : m.type === "Ingreso" ? "+" : ""}{dinero(m.amount, m.currency)}
                  </td>
                  <td data-rol="estado" className="px-4 py-3 text-center">
                    <span className={cn("rounded-full px-2.5 py-1 text-xs font-medium", COLOR[m.status])}>{m.status}</span>
                  </td>
                  <td data-rol="acciones" className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      {m.invoice_id && (
                        <Link href={`/admin/accounting/facturacion?factura=${m.invoice_id}&tipo=${m.invoice_type}`} title={`Ver la factura ${m.invoice_number}`} aria-label={`Ver la factura ${m.invoice_number}`} className="rounded-lg p-1.5 text-secondary hover:bg-secondary/10">
                          <FileText size={15} />
                        </Link>
                      )}
                      {!dePago && (
                        <>
                          {m.status === "Pendiente" && (
                            <BotonIcono titulo="Marcar completado" color="text-green-600 hover:bg-green-100" disabled={ocupado === m.id} onClick={() => void completar(m)}><Check size={15} /></BotonIcono>
                          )}
                          {m.status === "Anulado" ? (
                            <BotonIcono titulo="Recuperar" color="text-green-600 hover:bg-green-100" disabled={ocupado === m.id} onClick={() => void cambiar(m, { status: m.date.slice(0, 10) > hoy() ? "Pendiente" : "Completado" }, `${m.type} recuperado.`)}><RotateCcw size={15} /></BotonIcono>
                          ) : (
                            <>
                              <BotonIcono titulo="Editar" onClick={() => setAbrir({ tipo: m.type, de: m })}><Edit size={15} /></BotonIcono>
                              <BotonIcono titulo="Anular" color="text-destructive hover:bg-destructive/10" onClick={() => void anular(m)}><Trash2 size={15} /></BotonIcono>
                            </>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {extracto && <Extracto banco={extracto} alCerrar={() => setExtracto(null)} alGuardar={() => void cargar()} />}
      {abrir && (
        <TransactionModal
          key={`${abrir.de?.id}-${abrir.copia}-${abrir.tipo}`}
          abrir={abrir}
          bancos={bancos}
          alCerrar={() => setAbrir(null)}
          alGuardar={() => void cargar()}
          alCopiar={(m) => setAbrir({ tipo: m.type, de: m, copia: true })}
        />
      )}
    </div>
  );
}
