"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Download, Edit, FileCheck, FileText, Plus, RotateCcw, Send, Trash2, X, Zap } from "lucide-react";
import { avisar, confirmar, mensajeDe } from "../../../dialogos";
import { diasHasta, verDia } from "../../../fechas";
import { cn } from "../../../utils";
import { COLOR_ESTADO, ESTADOS_COTIZACION, dinero, sumar, verEstado } from "../../comun";
import { pedir } from "../../../pedir";
import { BotonIcono, Buscador, Cargando, Fallo, contiene } from "../../../piezas";
import { BotonesPDF, Estado } from "../piezas";
import { Facturar } from "./components/Facturar";
import { Propuesta } from "./components/Propuesta";
import { Rapida } from "./components/Rapida";
import { QuoteModal, type AbrirCotizacion } from "./components/QuoteModal";

interface Cotizacion {
  id: number;
  number: string;
  client_name: string | null;
  issue_date: string;
  expiry_date: string;
  currency: string;
  total: number;
  status: string;
  converted_invoice_id: number | null;
  invoice_number: string | null;
  /** Qué parte ya está en facturas, de 0 a 100. */
  invoiced_pct: number;
  /** Si ya tiene escrita la propuesta. */
  propuesta: boolean;
}

interface Paso {
  texto: string;
  icono: React.ReactNode;
  clase: string;
  hacer: () => void;
}

const RUTA = "/api/accounting/quotes";
/** Las que ya son factura o se anularon no piden nada: se ven en la lista. */
const COLUMNAS = ["Borrador", "Enviada", "Aceptada", "Rechazada", "Vencida"];

const AZUL = "bg-blue-600 text-white hover:bg-blue-700";
const VERDE = "bg-green-600 text-white hover:bg-green-700";
const LINEA = "border border-border text-foreground hover:bg-secondary/5";

export default function CotizacionesPage() {
  const router = useRouter();
  const [facturar, setFacturar] = React.useState<Cotizacion | null>(null);
  const [vista, setVista] = React.useState<"tablero" | "lista">("tablero");
  const [cotizaciones, setCotizaciones] = React.useState<Cotizacion[] | null>(null);
  const [fallo, setFallo] = React.useState("");
  const [busca, setBusca] = React.useState("");
  const [estado, setEstado] = React.useState("");
  const [abrir, setAbrir] = React.useState<AbrirCotizacion | null>(null);
  const [rapida, setRapida] = React.useState(false);
  const [propuesta, setPropuesta] = React.useState<number | null>(null);
  const [ocupada, setOcupada] = React.useState<number | null>(null);

  const cargar = React.useCallback(async () => {
    setFallo("");
    try {
      setCotizaciones(await pedir<Cotizacion[]>(RUTA));
    } catch (e) {
      setFallo(mensajeDe(e));
    }
  }, []);
  React.useEffect(() => void cargar(), [cargar]);

  /* Se llega aquí desde el calendario, a una concreta, o desde un lead, a hacer una nueva. */
  React.useEffect(() => {
    const donde = new URLSearchParams(window.location.search);
    const id = Number(donde.get("cotizacion"));
    const cliente = donde.get("cliente");
    if (donde.get("propuesta")) {
      setPropuesta(Number(donde.get("propuesta")));
      window.history.replaceState(null, "", window.location.pathname);
      return;
    }
    if (!id && !cliente && !donde.has("nueva")) return;
    setAbrir(id ? { id } : { cliente: cliente ?? undefined, lead: donde.get("lead") ?? undefined });
    window.history.replaceState(null, "", window.location.pathname);
  }, []);

  const marcar = async (q: Cotizacion, status: string, dicho: string) => {
    setOcupada(q.id);
    try {
      await pedir(`${RUTA}/${q.id}`, { metodo: "PUT", datos: { status } });
      avisar(`${q.number}: ${dicho}.`);
      await cargar();
    } catch (e) {
      avisar(mensajeDe(e), "mal");
    } finally {
      setOcupada(null);
    }
  };

  /** Compartir el PDF desde el celular es enviarla; se pregunta para no tener que marcarla aparte. */
  const trasCompartir = (q: Cotizacion) => {
    if (q.status !== "Borrador") return;
    void confirmar({
      titulo: `¿Marcar ${q.number} como enviada?`,
      texto: "Así sabes que quedó esperando respuesta.",
      aceptar: "Marcar enviada",
      hacer: () => marcar(q, "Enviada", "enviada"),
    });
  };

  const anular = (q: Cotizacion) =>
    confirmar({
      titulo: `¿Anular ${q.number}?`,
      texto: "Sale del tablero. Se puede recuperar desde la lista, en «Anulada».",
      aceptar: "Anular",
      peligro: true,
      hacer: async () => {
        await pedir(`${RUTA}/${q.id}`, { metodo: "DELETE" });
        avisar(`${q.number} anulada.`);
        await cargar();
      },
    });

  /** Lo que sigue con cada cotización, según cómo va. */
  const pasos = (q: Cotizacion): Paso[] => {
    const aceptar = { texto: "Aceptada", icono: <Check size={15} />, clase: VERDE, hacer: () => void marcar(q, "Aceptada", "aceptada") };
    const rechazar = { texto: "Rechazada", icono: <X size={15} />, clase: LINEA, hacer: () => void marcar(q, "Rechazada", "rechazada") };
    switch (q.status) {
      case "Borrador":
        return [{ texto: "Marcar enviada", icono: <Send size={15} />, clase: AZUL, hacer: () => void marcar(q, "Enviada", "enviada") }];
      case "Enviada":
      case "Vencida":
        return [aceptar, rechazar];
      case "Aceptada":
      case "Convertida":
        // Convertida del todo no pide nada; si se anuló su factura, vuelve a estar por facturar.
        if (q.invoiced_pct >= 100) return [];
        return [{ texto: q.invoiced_pct > 0 ? "Facturar el resto" : "Facturar", icono: <FileCheck size={15} />, clase: VERDE, hacer: () => setFacturar(q) }];
      case "Rechazada":
        return [{ texto: "Volver a enviada", icono: <RotateCcw size={15} />, clase: LINEA, hacer: () => void marcar(q, "Enviada", "enviada") }];
      case "Anulada":
        return [{ texto: "Recuperar", icono: <RotateCcw size={15} />, clase: LINEA, hacer: () => void marcar(q, "Borrador", "recuperada como borrador") }];
      default:
        return [];
    }
  };

  const halladas = (cotizaciones ?? []).filter((q) => contiene(busca, q.number, q.client_name));
  const enLista = halladas.filter((q) => (estado ? q.status === estado : q.status !== "Anulada"));

  const vence = (q: Cotizacion) => {
    const dias = diasHasta(q.expiry_date);
    if (q.status !== "Enviada" || dias > 7) return `Válida hasta el ${verDia(q.expiry_date)}`;
    return dias === 0 ? "Vence hoy" : dias === 1 ? "Vence mañana" : `Vence en ${dias} días`;
  };

  return (
    <div className="space-y-6">
      <div className="pnl-encabezado flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold text-secondary">Cotizaciones</h2>
          <p className="mt-1 text-sm text-muted-foreground">Lo que se ha ofrecido y en qué va cada propuesta.</p>
        </div>
        <div className="flex gap-2">
          <div className="pnl-segmentos flex overflow-hidden rounded-lg border border-border">
            {(["tablero", "lista"] as const).map((v) => (
              <button key={v} type="button" aria-pressed={vista === v} onClick={() => setVista(v)} className={cn("px-3 py-1.5 text-sm font-medium transition-colors", vista === v ? "bg-secondary text-white" : "text-muted-foreground hover:bg-secondary/5")}>
                {v === "tablero" ? "Tablero" : "Lista"}
              </button>
            ))}
          </div>
          <a href="/api/accounting/export?entity=quotes" download className="flex items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-secondary/5">
            <Download size={16} /> Exportar
          </a>
          <button type="button" onClick={() => setRapida(true)} className="flex items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-secondary/5">
            <Zap size={16} /> Rápida
          </button>
          <button type="button" onClick={() => setAbrir({})} className="flex items-center gap-2 rounded-lg bg-primary px-4 py-1.5 text-sm font-medium text-white transition-colors hover:bg-primary/90">
            <Plus size={16} /> Nueva cotización
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Buscador valor={busca} alCambiar={setBusca} pista="Buscar por número o cliente" />
        {vista === "lista" && (
          <select aria-label="Filtrar por estado" value={estado} onChange={(e) => setEstado(e.target.value)} className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground">
            <option value="">Todas las vigentes</option>
            {ESTADOS_COTIZACION.map((e) => <option key={e} value={e}>{verEstado(e)}</option>)}
          </select>
        )}
      </div>

      {fallo && <Fallo texto={fallo} reintentar={() => void cargar()} />}

      {!cotizaciones ? (
        !fallo && <Cargando texto="Cargando cotizaciones…" />
      ) : vista === "tablero" ? (
        <div className="pnl-tablero flex gap-4 overflow-x-auto pb-4">
          {COLUMNAS.map((columna) => {
            const suyas = halladas.filter((q) => q.status === columna);
            return (
              <div key={columna} className="w-72 flex-shrink-0">
                <div className={cn("mb-3 rounded-lg border px-3 py-2 text-sm font-semibold", COLOR_ESTADO[columna])}>
                  <div className="flex items-center justify-between">
                    <span>{columna}</span>
                    <span className="rounded-full bg-white/60 px-2 py-0.5 text-xs">{suyas.length}</span>
                  </div>
                  <p className="mt-0.5 text-xs font-medium">{sumar(suyas, (q) => q.total)}</p>
                </div>
                <div className="space-y-3">
                  {suyas.length === 0 ? (
                    <div className="rounded-xl border-2 border-dashed border-border p-4 text-center text-xs text-muted-foreground">Sin cotizaciones</div>
                  ) : (
                    suyas.map((q) => (
                      <article key={q.id} className="rounded-xl border border-border bg-background p-4 shadow-sm">
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold text-primary">{q.number}</span>
                          <div className="-mr-1.5 flex">
                            <BotonesPDF url={`${RUTA}/${q.id}/pdf${q.propuesta ? "?tipo=propuesta" : ""}`} nombre={q.number} alCompartir={() => trasCompartir(q)} />
                            <BotonIcono titulo={q.propuesta ? `Propuesta de ${q.number}` : `Escribir la propuesta de ${q.number}`} color={q.propuesta ? "text-primary hover:bg-primary/10" : undefined} onClick={() => setPropuesta(q.id)}><FileText size={15} /></BotonIcono>
                            <BotonIcono titulo={`Editar ${q.number}`} onClick={() => setAbrir({ id: q.id })}><Edit size={15} /></BotonIcono>
                            {!q.invoiced_pct && (
                              <BotonIcono titulo={`Anular ${q.number}`} color="text-destructive hover:bg-destructive/10" onClick={() => void anular(q)}><Trash2 size={15} /></BotonIcono>
                            )}
                          </div>
                        </div>
                        <p className="text-sm font-semibold text-foreground">{q.client_name ?? "Sin cliente"}</p>
                        <p className={cn("mt-0.5 text-xs", q.status === "Vencida" ? "font-semibold text-orange-700" : "text-muted-foreground")}>
                          {q.status === "Vencida" ? `Venció el ${verDia(q.expiry_date)}` : vence(q)}
                        </p>
                        <p className="mt-3 text-base font-bold text-primary">{dinero(q.total, q.currency)}</p>
                        {q.invoiced_pct > 0 && (
                          <div className="mt-2">
                            <div className="h-1.5 overflow-hidden rounded-full bg-secondary/10">
                              <div className="h-full rounded-full bg-green-600" style={{ width: `${q.invoiced_pct}%` }} />
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">
                              Facturado {q.invoiced_pct}% en{" "}
                              <Link href={`/admin/accounting/facturacion?factura=${q.converted_invoice_id}`} className="font-medium text-primary underline underline-offset-4">{q.invoice_number}</Link>
                            </p>
                          </div>
                        )}
                        <div className="mt-3 flex gap-1.5">
                          {pasos(q).map((p) => (
                            <button key={p.texto} type="button" disabled={ocupada === q.id} onClick={p.hacer} className={cn("flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-medium transition-colors disabled:opacity-60", p.clase)}>
                              {p.icono} {p.texto}
                            </button>
                          ))}
                        </div>
                      </article>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="pnl-marco overflow-hidden rounded-xl border border-border bg-background shadow-sm">
          <table className="pnl-tabla w-full text-sm">
            <thead className="border-b border-border bg-secondary/5 text-xs font-medium text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-left">Número</th>
                <th className="px-4 py-3 text-left">Cliente</th>
                <th className="px-4 py-3 text-left">Emisión</th>
                <th className="px-4 py-3 text-left">Válida hasta</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-center">Estado</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {enLista.length === 0 && (
                <tr><td colSpan={7} className="px-4 py-6 text-center text-muted-foreground">{busca || estado ? "Ninguna cotización coincide." : "Todavía no hay cotizaciones."}</td></tr>
              )}
              {enLista.map((q) => (
                <tr key={q.id} className="border-b border-border transition-colors hover:bg-secondary/5">
                  <td data-rol="clave" className="px-4 py-3 font-mono text-xs font-bold text-primary">{q.number}</td>
                  <td data-rol="titulo" className="px-4 py-3 font-medium text-foreground">{q.client_name ?? "Sin cliente"}</td>
                  <td data-t="Emisión" className="px-4 py-3 text-muted-foreground">{verDia(q.issue_date)}</td>
                  <td data-t="Válida hasta" className="whitespace-nowrap px-4 py-3 text-muted-foreground">{verDia(q.expiry_date)}</td>
                  <td data-rol="valor" className="px-4 py-3 text-right font-bold text-foreground">{dinero(q.total, q.currency)}</td>
                  <td data-rol="estado" className="px-4 py-3 text-center">
                    <Estado estado={q.status} />
                    {q.invoiced_pct > 0 && q.invoiced_pct < 100 && <span className="mt-1 block text-xs text-muted-foreground">Facturada {q.invoiced_pct}%</span>}
                  </td>
                  <td data-rol="acciones" className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      {q.converted_invoice_id && (
                        <Link href={`/admin/accounting/facturacion?factura=${q.converted_invoice_id}`} title={`Ver la factura ${q.invoice_number ?? ""}`} aria-label={`Ver la factura ${q.invoice_number ?? ""}`} className="rounded-lg p-1.5 text-green-600 hover:bg-green-100">
                          <FileCheck size={15} />
                        </Link>
                      )}
                      {pasos(q).map((p) => (
                        <BotonIcono key={p.texto} titulo={p.texto} color="text-green-600 hover:bg-green-100" disabled={ocupada === q.id} onClick={p.hacer}>{p.icono}</BotonIcono>
                      ))}
                      <BotonesPDF url={`${RUTA}/${q.id}/pdf${q.propuesta ? "?tipo=propuesta" : ""}`} nombre={q.number} alCompartir={() => trasCompartir(q)} />
                      <BotonIcono titulo={q.propuesta ? "Ver la propuesta" : "Escribir la propuesta"} color={q.propuesta ? "text-primary hover:bg-primary/10" : undefined} onClick={() => setPropuesta(q.id)}><FileText size={15} /></BotonIcono>
                      <BotonIcono titulo="Editar" onClick={() => setAbrir({ id: q.id })}><Edit size={15} /></BotonIcono>
                      {q.status !== "Anulada" && !q.converted_invoice_id && (
                        <BotonIcono titulo="Anular" color="text-destructive hover:bg-destructive/10" onClick={() => void anular(q)}><Trash2 size={15} /></BotonIcono>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {facturar && (
        <Facturar
          q={facturar}
          alCerrar={() => setFacturar(null)}
          alFacturar={(f) => {
            avisar(`Factura ${f.number} creada en borrador. Revísala y márcala como enviada.`);
            router.push(`/admin/accounting/facturacion?factura=${f.id}`);
          }}
        />
      )}
      {rapida && <Rapida alCerrar={() => setRapida(false)} alCrear={() => void cargar()} />}
      {propuesta && <Propuesta key={propuesta} id={propuesta} alCerrar={() => setPropuesta(null)} alGuardar={() => void cargar()} />}
      <QuoteModal abrir={abrir} alCerrar={() => setAbrir(null)} alGuardar={() => void cargar()} alCopiar={(id) => setAbrir({ id, copia: true })} />
    </div>
  );
}
