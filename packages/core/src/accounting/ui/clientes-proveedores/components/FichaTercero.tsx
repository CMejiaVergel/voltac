"use client";

import * as React from "react";
import Link from "next/link";
import { Edit, FilePlus2, FileSignature, Mail, MapPin, Phone } from "lucide-react";
import { mensajeDe } from "../../../../dialogos";
import { verDia } from "../../../../fechas";
import { cn } from "../../../../utils";
import { dinero, sumar } from "../../../comun";
import { pedir } from "../../../../pedir";
import { Cargando, Fallo, Ventana } from "../../../../piezas";
import { Estado } from "../../piezas";
import { RESPONSABILIDADES, responsabilidades } from "../../../impuestos";
import type { Ficha } from "./ThirdPartyModal";

interface Documento {
  id: number;
  number: string;
  issue_date: string;
  due_date?: string;
  expiry_date?: string;
  currency: string;
  total: number;
  status: string;
  balance?: number;
}

interface Hecho {
  fecha: string;
  que: string;
  nota: string;
  total: number;
  moneda: string;
  enlace: string;
}
type Completa = Ficha & { facturas: Documento[]; cotizaciones: Documento[]; historia: Hecho[] };

/** El estado de cuenta de una empresa: cómo contactarla, qué se le ha ofrecido y qué debe. */
export function FichaTercero({ id, proveedor, alCerrar, alEditar }: { id: number; proveedor: boolean; alCerrar: () => void; alEditar: (f: Ficha) => void }) {
  const [ficha, setFicha] = React.useState<Completa | null>(null);
  const [fallo, setFallo] = React.useState("");
  const [vista, setVista] = React.useState<"documentos" | "historia">("historia");

  const cargar = React.useCallback(() => {
    setFallo("");
    pedir<Completa>(`/api/accounting/${proveedor ? "suppliers" : "clients"}/${id}`).then(setFicha, (e) => setFallo(mensajeDe(e)));
  }, [id, proveedor]);
  React.useEffect(cargar, [cargar]);

  if (!ficha) {
    return (
      <Ventana titulo={proveedor ? "Proveedor" : "Cliente"} ancho="max-w-2xl" alCerrar={alCerrar}>
        {fallo ? <div className="p-6"><Fallo texto={fallo} reintentar={cargar} /></div> : <Cargando />}
      </Ventana>
    );
  }

  const cobradas = ficha.facturas.filter((f) => f.status !== "Borrador");
  const vencidas = cobradas.filter((f) => f.status === "Vencida");
  const tipo = proveedor ? "received" : "emitted";
  const contacto = [
    ficha.phone && { icono: <Phone size={16} />, texto: ficha.phone, href: `tel:${ficha.phone.replace(/[^+\d]/g, "")}` },
    ficha.email && { icono: <Mail size={16} />, texto: ficha.email, href: `mailto:${ficha.email}` },
    ficha.address && { icono: <MapPin size={16} />, texto: ficha.address },
  ].filter(Boolean) as { icono: React.ReactNode; texto: string; href?: string }[];

  const lista = (titulo: string, vacio: string, documentos: Documento[], href: (d: Documento) => string) => (
    <section>
      <h4 className="mb-2 font-semibold text-foreground">{titulo}</h4>
      {documentos.length === 0 ? (
        <p className="text-sm text-muted-foreground">{vacio}</p>
      ) : (
        <ul className="divide-y divide-border border-y border-border">
          {documentos.map((d) => (
            <li key={d.id}>
              <Link href={href(d)} className="flex items-center gap-3 py-2.5 text-sm transition-colors hover:bg-secondary/5">
                <span className="min-w-0 flex-1">
                  <span className="block font-mono text-xs font-semibold text-primary">{d.number}</span>
                  <span className="text-xs text-muted-foreground">{verDia(d.issue_date)}{!!d.balance && ` · saldo ${dinero(d.balance, d.currency)}`}</span>
                </span>
                <span className="flex shrink-0 flex-col-reverse items-end gap-1 sm:flex-row sm:items-center sm:gap-3">
                  <Estado estado={d.status} recibida={proveedor} />
                  <span className="font-semibold tabular-nums text-foreground">{dinero(d.total, d.currency)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  return (
    <Ventana
      titulo={ficha.name}
      detalle={[ficha.document_number && `${ficha.document_type || "NIT"} ${ficha.document_number}${ficha.dv ? `-${ficha.dv}` : ""}`, proveedor && ficha.category, ficha.ciudad, !ficha.is_active && "Inactivo"].filter(Boolean).join(" · ") || undefined}
      ancho="max-w-2xl"
      alCerrar={alCerrar}
    >
      <div className="pnl-hoja-cuerpo space-y-6 p-6">
        {contacto.length > 0 && (
          <ul className="space-y-1 text-sm">
            {contacto.map((c) => (
              <li key={c.texto} className="flex min-h-9 items-center gap-2.5 text-foreground">
                <span className="text-muted-foreground">{c.icono}</span>
                {c.href ? <a href={c.href} className="min-w-0 break-words underline underline-offset-4">{c.texto}</a> : c.texto}
              </li>
            ))}
          </ul>
        )}
        <p className="text-sm">
          <span className="text-muted-foreground">Ante la DIAN: </span>
          {ficha.responsabilidades ? responsabilidades(ficha.responsabilidades).map((c) => RESPONSABILIDADES[c]).filter(Boolean).join(", ") : "sin datos. Edítalo y súbele el RUT para calcular bien el IVA y las retenciones."}
        </p>
        {ficha.bank_account && <p className="text-sm"><span className="text-muted-foreground">Cuenta bancaria: </span>{ficha.bank_account}</p>}
        {ficha.notes && <p className="whitespace-pre-line text-sm text-muted-foreground">{ficha.notes}</p>}

        <dl className="grid grid-cols-3 gap-3 border-y border-border py-4 text-sm">
          {[
            { rotulo: "Facturado", valor: sumar(cobradas, (f) => f.total) },
            { rotulo: proveedor ? "Por pagar" : "Por cobrar", valor: sumar(cobradas, (f) => f.balance ?? 0) },
            { rotulo: "Vencido", valor: sumar(vencidas, (f) => f.balance ?? 0), alerta: vencidas.length > 0 },
          ].map((k) => (
            <div key={k.rotulo}>
              <dt className="text-muted-foreground">{k.rotulo}</dt>
              <dd className={cn("font-bold tabular-nums", k.alerta ? "text-orange-700" : "text-foreground")}>{k.valor}</dd>
            </div>
          ))}
        </dl>

        <div className="pnl-segmentos flex gap-2">
          {([["historia", "Historia"], ["documentos", "Facturas y cotizaciones"]] as const).map(([v, t]) => (
            <button key={v} type="button" aria-pressed={vista === v} onClick={() => setVista(v)} className={cn("rounded-lg border px-3 py-2 text-sm font-medium transition-colors", vista === v ? "border-secondary bg-secondary text-white" : "border-border text-muted-foreground hover:bg-secondary/5")}>{t}</button>
          ))}
        </div>
        {vista === "historia" && (ficha.historia.length ? (
          <ol className="relative ml-2 border-l-2 border-border">
            {ficha.historia.map((h, i) => (
              <li key={i} className="relative pl-5">
                <span aria-hidden className="absolute -left-[7px] top-4 h-3 w-3 rounded-full border-2 border-card bg-primary" />
                <Link href={h.enlace} className="flex items-baseline gap-3 rounded-lg py-2.5 text-sm transition-colors hover:bg-secondary/5">
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium text-foreground">{h.que}</span>
                    <span className="text-xs text-muted-foreground">{verDia(h.fecha)} · {h.nota}</span>
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums text-foreground">{dinero(h.total, h.moneda)}</span>
                </Link>
              </li>
            ))}
          </ol>
        ) : <p className="text-sm text-muted-foreground">Todavía no ha pasado nada con {proveedor ? "este proveedor" : "este cliente"}.</p>)}
        {vista === "documentos" && lista("Facturas", "Todavía no tiene facturas.", ficha.facturas, (d) => `/admin/accounting/facturacion?factura=${d.id}&tipo=${tipo}`)}
        {vista === "documentos" && !proveedor && lista("Cotizaciones", "Todavía no tiene cotizaciones.", ficha.cotizaciones, (d) => `/admin/accounting/cotizaciones?cotizacion=${d.id}`)}
      </div>
      <div className="pnl-hoja-pie flex flex-wrap justify-end gap-3 rounded-b-2xl border-t border-border bg-secondary/5 p-6">
        <button type="button" onClick={() => alEditar(ficha)} className="flex items-center justify-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-background">
          <Edit size={16} /> Editar
        </button>
        {!!ficha.is_active && (
          <Link
            href={proveedor ? `/admin/accounting/facturacion?tercero=${ficha.id}&tipo=received` : `/admin/accounting/cotizaciones?cliente=${ficha.id}`}
            className="flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90"
          >
            {proveedor ? <FilePlus2 size={16} /> : <FileSignature size={16} />} {proveedor ? "Nueva factura" : "Nueva cotización"}
          </Link>
        )}
      </div>
    </Ventana>
  );
}
