"use client";

import * as React from "react";
import { BellRing, CreditCard, FileMinus2, Download, Edit, FileText, Loader2, Plus, RotateCcw, Send, Trash2, Upload } from "lucide-react";
import { enlaceWhatsApp } from "../../../contacto";
import { avisar, confirmar, mensajeDe } from "../../../dialogos";
import { hoy, sumarDias, verDia } from "../../../fechas";
import { cn } from "../../../utils";
import { ESTADOS_FACTURA, dinero, sumar, verEstado } from "../../comun";
import { pedir } from "../../../pedir";
import { BotonIcono, Buscador, Fallo, contiene } from "../../../piezas";
import { BotonesPDF, Estado } from "../piezas";
import { InvoiceModal, type AbrirFactura, type TipoFactura } from "./components/InvoiceModal";
import { Notas } from "./components/Notas";
import { Pagos, type FacturaPagos } from "./components/Pagos";

interface Factura extends FacturaPagos {
  issue_date: string;
  due_date: string;
  paid: number;
  quote_number: string | null;
  quote_pct: number | null;
  third_party_phone: string | null;
  notas: number;
  retenido: number | null;
  cufe: string | null;
}

const RUTA = "/api/accounting/invoices";

const FALTANTES: Record<string, string> = {
  invoice_number: "el número",
  total: "el total",
  client_name_or_nit: "el cliente",
  issuer_name_or_nit: "el proveedor",
};

/* eslint-disable @typescript-eslint/no-explicit-any */
/** De lo que se leyó en el PDF a lo que espera el formulario. */
function deImportada(d: any) {
  const emision = d.issue_date || hoy();
  const iva = Math.round(((d.tax_total || 0) / (d.subtotal || 1)) * 100);
  const impuesto = iva === 19 ? "1" : iva === 5 ? "2" : "";
  const leidos = d.items?.length ? d.items : [{ description: "Servicios", quantity: 1, unit_price: d.subtotal || d.total || 0 }];
  return {
    number: d.invoice_number ?? "",
    third_party_id: d.third_party_id,
    sugerido: d.third_party_id ? null : { name: d.third_party_name ?? "", document_number: d.third_party_nit ?? "" },
    issue_date: emision,
    due_date: d.due_date || sumarDias(emision, 30),
    currency: d.currency || "COP",
    items: leidos.map((i: any) => ({
      description: i.description,
      quantity: i.quantity || 1,
      unit_price: i.unit_price || "",
      discount_pct: i.discount_pct || "",
      tax_id: String(i.tax_id ?? impuesto),
    })),
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export default function FacturacionPage() {
  const [tipo, setTipo] = React.useState<TipoFactura>("emitted");
  const [facturas, setFacturas] = React.useState<Factura[] | null>(null);
  const [fallo, setFallo] = React.useState("");
  const [busca, setBusca] = React.useState("");
  const [estado, setEstado] = React.useState("");
  const [abrir, setAbrir] = React.useState<AbrirFactura | null>(null);
  const [notas, setNotas] = React.useState<Factura | null>(null);
  const [pagos, setPagos] = React.useState<Factura | null>(null);
  const [ocupada, setOcupada] = React.useState<number | null>(null);
  const [leyendo, setLeyendo] = React.useState(false);
  const archivo = React.useRef<HTMLInputElement>(null);
  const recibidas = tipo === "received";

  const cargar = React.useCallback(async () => {
    setFallo("");
    try {
      setFacturas(await pedir<Factura[]>(`${RUTA}?type=${tipo}`));
    } catch (e) {
      setFallo(mensajeDe(e));
    }
  }, [tipo]);
  React.useEffect(() => void cargar(), [cargar]);

  /* Desde una cotización o el calendario se llega a una factura; desde el resumen o una ficha, a hacer una nueva. */
  React.useEffect(() => {
    const busca = new URLSearchParams(window.location.search);
    const id = Number(busca.get("factura"));
    const tercero = busca.get("tercero") ?? undefined;
    if (!id && !tercero && !busca.has("nueva")) return;
    const suyo: TipoFactura = busca.get("tipo") === "received" ? "received" : "emitted";
    setTipo(suyo);
    setAbrir(id ? { id, tipo: suyo } : { tipo: suyo, tercero });
    window.history.replaceState(null, "", window.location.pathname);
  }, []);

  const cambiarTipo = (t: TipoFactura) => {
    if (t === tipo) return;
    setFacturas(null);
    setTipo(t);
    setBusca("");
    setEstado("");
  };

  const marcar = async (f: Factura, status: string, dicho: string) => {
    setOcupada(f.id);
    try {
      await pedir(`${RUTA}/${f.id}`, { metodo: "PUT", datos: { status } });
      avisar(`${f.number}: ${dicho}.`);
      await cargar();
    } catch (e) {
      avisar(mensajeDe(e), "mal");
    } finally {
      setOcupada(null);
    }
  };

  /** Compartir el PDF desde el celular es enviarla; se pregunta para no tener que marcarla aparte. */
  const trasCompartir = (f: Factura) => {
    if (f.status !== "Borrador" || recibidas) return;
    void confirmar({
      titulo: `¿Marcar ${f.number} como enviada?`,
      texto: "Desde ahí cuenta como plata por cobrar y se le pueden registrar pagos.",
      aceptar: "Marcar enviada",
      hacer: () => marcar(f, "Enviada", "enviada"),
    });
  };

  /** El recordatorio de cobro, ya escrito. Lo revisa y lo manda la persona. */
  const recordatorio = (f: Factura) =>
    recibidas || !(f.balance > 0) || ["Borrador", "Anulada"].includes(f.status)
      ? null
      : enlaceWhatsApp(
          f.third_party_phone,
          `Hola. Le recuerdo la factura ${f.number} por ${dinero(f.balance, f.currency)}, que ${f.status === "Vencida" ? "venció" : "vence"} el ${verDia(f.due_date)}. ¿Me confirma cuándo quedaría el pago? Gracias.`,
        );

  const anular = (f: Factura) =>
    confirmar({
      titulo: `¿Anular la factura ${f.number}?`,
      texto: "Deja de contar en los totales. Se puede recuperar filtrando por «Anulada».",
      aceptar: "Anular",
      peligro: true,
      hacer: async () => {
        await pedir(`${RUTA}/${f.id}`, { metodo: "DELETE" });
        avisar(`Factura ${f.number} anulada.`);
        await cargar();
      },
    });

  const importar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const elegido = e.target.files?.[0];
    e.target.value = "";
    if (!elegido) return;
    setLeyendo(true);
    const formulario = new FormData();
    formulario.append("file", elegido);
    formulario.append("type", tipo);
    try {
      const leida = await pedir(`${RUTA}/import-pdf`, { metodo: "POST", archivo: formulario });
      const faltan: string[] = (leida.validation?.missingFields ?? []).map((c: string) => FALTANTES[c] ?? c);
      if (faltan.length) avisar(`No se alcanzó a leer ${faltan.join(" ni ")}. Complétalo antes de guardar.`, "mal");
      setAbrir({ tipo, datos: deImportada(leida) });
    } catch (error) {
      avisar(mensajeDe(error), "mal");
    } finally {
      setLeyendo(false);
    }
  };

  const halladas = (facturas ?? []).filter(
    (f) => contiene(busca, f.number, f.third_party_name) && (estado ? f.status === estado : f.status !== "Anulada"),
  );
  const abiertas = halladas.filter((f) => !["Borrador", "Anulada"].includes(f.status));
  const vencidas = halladas.filter((f) => f.status === "Vencida");

  return (
    <div className="space-y-6">
      <input ref={archivo} type="file" accept="application/pdf,.pdf" className="hidden" aria-label="Factura en PDF" onChange={(e) => void importar(e)} />

      <div className="pnl-encabezado flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold text-secondary">Facturación</h2>
          <p className="mt-1 text-sm text-muted-foreground">Emitidas: lo que cobras. Recibidas: lo que te cobran y toca pagar.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`/api/accounting/export?entity=invoices&type=${tipo}`} download className="flex items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-secondary/5">
            <Download size={16} /> Exportar
          </a>
          <button type="button" onClick={() => archivo.current?.click()} disabled={leyendo} className="flex items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-secondary/5 disabled:opacity-60">
            {leyendo ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />} {leyendo ? "Leyendo…" : "Importar PDF"}
          </button>
          <button type="button" onClick={() => setAbrir({ tipo })} className="flex items-center gap-2 rounded-lg bg-primary px-4 py-1.5 text-sm font-medium text-white transition-colors hover:bg-primary/90">
            <Plus size={16} /> Nueva factura
          </button>
        </div>
      </div>

      <div className="pnl-segmentos flex border-b border-border">
        {([["emitted", "Emitidas"], ["received", "Recibidas"]] as const).map(([t, texto]) => (
          <button key={t} type="button" aria-pressed={tipo === t} onClick={() => cambiarTipo(t)} className={cn("relative flex items-center gap-2 px-4 py-3 text-sm font-medium transition-colors", tipo === t ? "text-primary" : "text-muted-foreground hover:text-foreground")}>
            <FileText size={16} /> {texto}
            {tipo === t && <span className="absolute bottom-0 left-0 h-0.5 w-full rounded-t-full bg-primary" />}
          </button>
        ))}
      </div>

      <div className="pnl-cifras grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { rotulo: "Total", valor: sumar(halladas, (f) => f.total), color: "text-foreground" },
          { rotulo: recibidas ? "Pagado" : "Cobrado", valor: sumar(halladas, (f) => f.paid), color: "text-green-600" },
          { rotulo: recibidas ? "Por pagar" : "Por cobrar", valor: sumar(abiertas, (f) => f.balance), color: "text-amber-600", nota: vencidas.length ? `Vencido: ${sumar(vencidas, (f) => f.balance)}` : "" },
          { rotulo: "En borrador", valor: sumar(halladas.filter((f) => f.status === "Borrador"), (f) => f.balance), color: "text-foreground" },
        ].map((k) => (
          <div key={k.rotulo} className="rounded-xl border border-border bg-background p-4 shadow-sm">
            <p className="text-xs font-medium text-muted-foreground">{k.rotulo}</p>
            <p className={cn("mt-1 text-lg font-bold", k.color)}>{facturas ? k.valor : "…"}</p>
            {k.nota && <p className="mt-0.5 text-xs font-semibold text-orange-700">{k.nota}</p>}
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Buscador valor={busca} alCambiar={setBusca} pista={`Buscar por número o ${recibidas ? "proveedor" : "cliente"}`} />
        <select aria-label="Filtrar por estado" value={estado} onChange={(e) => setEstado(e.target.value)} className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground">
          <option value="">Todas las vigentes</option>
          {ESTADOS_FACTURA.map((e) => <option key={e} value={e}>{verEstado(e, recibidas)}</option>)}
        </select>
      </div>

      {fallo && <Fallo texto={fallo} reintentar={() => void cargar()} />}

      <div className="pnl-marco overflow-hidden rounded-xl border border-border bg-background shadow-sm">
        <table className="pnl-tabla w-full text-sm">
          <thead className="border-b border-border bg-secondary/5 text-xs font-medium text-muted-foreground">
            <tr>
              <th className="px-4 py-3 text-left">Número</th>
              <th className="px-4 py-3 text-left">{recibidas ? "Proveedor" : "Cliente"}</th>
              <th className="px-4 py-3 text-left">Vence</th>
              <th className="px-4 py-3 text-right">Total</th>
              <th className="px-4 py-3 text-right">Saldo</th>
              <th className="px-4 py-3 text-center">Estado</th>
              <th className="px-4 py-3 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {!facturas ? (
              <tr><td colSpan={7} className="px-4 py-6 text-center text-muted-foreground">{fallo ? "—" : "Cargando facturas…"}</td></tr>
            ) : (
              halladas.length === 0 && (
                <tr><td colSpan={7} className="px-4 py-6 text-center text-muted-foreground">{busca || estado ? "Ninguna factura coincide." : `Todavía no hay facturas ${recibidas ? "recibidas" : "emitidas"}.`}</td></tr>
              )
            )}
            {halladas.map((f) => (
              <tr key={f.id} className="border-b border-border transition-colors hover:bg-secondary/5">
                <td data-rol="clave" className="px-4 py-3 font-mono break-words text-xs font-semibold text-primary">{f.number}</td>
                <td data-rol="titulo" className="px-4 py-3 font-medium text-foreground">
                  {f.third_party_name ?? "Sin nombre"}
                  {f.quote_number && <span className="block text-xs font-normal text-muted-foreground">De {f.quote_number}{f.quote_pct! < 100 && ` (${f.quote_pct}%)`}</span>}
                </td>
                <td data-t="Vence" className={cn("whitespace-nowrap px-4 py-3", f.status === "Vencida" ? "font-semibold text-orange-700" : "text-foreground")}>
                  {verDia(f.due_date)}
                  <span className="block text-xs font-normal text-muted-foreground">del {verDia(f.issue_date)}</span>
                </td>
                <td data-rol="valor" className="whitespace-nowrap px-4 py-3 text-right font-semibold text-foreground">
                  {dinero(f.total, f.currency)}
                  {!!f.retenido && <span className="block text-xs font-normal text-muted-foreground">retienen {dinero(f.retenido, f.currency)}</span>}
                </td>
                <td data-t="Saldo" className="whitespace-nowrap px-4 py-3 text-right text-foreground">{f.status === "Anulada" ? "—" : dinero(f.balance, f.currency)}</td>
                <td data-rol="estado" className="px-4 py-3 text-center"><Estado estado={f.status} recibida={recibidas} /></td>
                <td data-rol="acciones" className="px-4 py-3 text-right">
                  <div className="flex items-center justify-end gap-1.5">
                    {f.status === "Borrador" && (
                      <BotonIcono titulo={recibidas ? "Dejar por pagar" : "Marcar enviada"} color="text-green-600 hover:bg-green-100" disabled={ocupada === f.id} onClick={() => void marcar(f, "Enviada", recibidas ? "por pagar" : "enviada")}><Send size={15} /></BotonIcono>
                    )}
                    {f.status === "Anulada" ? (
                      <BotonIcono titulo="Recuperar" color="text-green-600 hover:bg-green-100" disabled={ocupada === f.id} onClick={() => void marcar(f, "Borrador", "recuperada como borrador")}><RotateCcw size={15} /></BotonIcono>
                    ) : (
                      // Un borrador todavía no se le ha cobrado a nadie: primero se envía.
                      (f.status !== "Borrador" || f.paid > 0) && (
                        <BotonIcono titulo={f.balance > 0 ? "Registrar pago" : "Ver pagos"} color="text-green-600 hover:bg-green-100" onClick={() => setPagos(f)}><CreditCard size={15} /></BotonIcono>
                      )
                    )}
                    {recordatorio(f) && (
                      <a href={recordatorio(f)!} target="_blank" rel="noreferrer" title="Recordar el pago por WhatsApp" aria-label={`Recordar el pago de ${f.number} por WhatsApp`} className="rounded-lg p-1.5 text-amber-600 transition-colors hover:bg-amber-100">
                        <BellRing size={15} />
                      </a>
                    )}
                    <BotonesPDF url={`${RUTA}/${f.id}/pdf`} nombre={f.number} alCompartir={() => trasCompartir(f)} />
                    {!["Borrador", "Anulada"].includes(f.status) && (
                      <BotonIcono titulo="Notas crédito" color="text-purple-700 hover:bg-purple-100" onClick={() => setNotas(f)}><FileMinus2 size={15} /></BotonIcono>
                    )}
                    <BotonIcono titulo="Editar" onClick={() => setAbrir({ id: f.id, tipo })}><Edit size={15} /></BotonIcono>
                    {!["Anulada", "Acreditada"].includes(f.status) && !f.cufe && !f.notas && (
                      <BotonIcono titulo="Anular" color="text-destructive hover:bg-destructive/10" onClick={() => void anular(f)}><Trash2 size={15} /></BotonIcono>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <InvoiceModal
        abrir={abrir}
        alCerrar={() => setAbrir(null)}
        alGuardar={(t) => (t === tipo ? void cargar() : cambiarTipo(t))}
        alCopiar={(id, t) => setAbrir({ id, tipo: t, copia: true })}
      />
      {notas && <Notas factura={notas} alCerrar={() => setNotas(null)} alCambiar={() => void cargar()} />}
      {pagos && <Pagos factura={pagos} alCerrar={() => setPagos(null)} alCambiar={() => void cargar()} />}
    </div>
  );
}
