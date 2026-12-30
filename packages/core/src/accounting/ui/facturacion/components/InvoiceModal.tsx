"use client";

import * as React from "react";
import Link from "next/link";
import { FormProvider, useForm } from "react-hook-form";
import { Copy } from "lucide-react";
import { avisar, mensajeDe } from "../../../../dialogos";
import { hoy, sumarDias } from "../../../../fechas";
import { FACTURA_A_MANO, MONEDAS, verEstado } from "../../../comun";
import { leerRetenciones, type Retencion } from "../../../impuestos";
import { Categoria } from "../../Categoria";
import { RENGLON, Renglones, renglonesDe, type DatosDocumento } from "../../documento/Renglones";
import { Tercero } from "../../documento/Tercero";
import { useDocumento } from "../../documento/useDocumento";
import { Fiscal } from "./Fiscal";
import { pedir } from "../../../../pedir";
import { CAMPO, Campo, Cargando, Fallo, Nota, PieFormulario, Ventana } from "../../../../piezas";

export type TipoFactura = "emitted" | "received";

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Qué factura se abre. Sin `id` es nueva; con `copia`, nueva con los datos de otra; `datos` es lo que se leyó de un PDF. */
export interface AbrirFactura {
  id?: number;
  tipo: TipoFactura;
  copia?: boolean;
  /** Para quién, cuando se viene de su ficha. */
  tercero?: string;
  datos?: any;
}

interface Datos extends DatosDocumento {
  type: TipoFactura;
  number: string;
  third_party_id: string;
  issue_date: string;
  due_date: string;
  status: string;
  account_id: string;
  concepto: string;
  retenciones: Retencion[];
  trm: string;
  clase: string;
  medio_pago: string;
  cufe: string;
}

interface Props {
  abrir: AbrirFactura;
  alCerrar: () => void;
  alGuardar: (tipo: TipoFactura) => void;
  alCopiar: (id: number, tipo: TipoFactura) => void;
}

const RUTA = "/api/accounting/invoices";

/** Los plazos de siempre. Escoger «30 días» es más rápido y falla menos que contar en el calendario. */
const PLAZOS = [0, 8, 15, 30, 45, 60];
const plazoEntre = (desde: string, hasta: string) => PLAZOS.find((p) => desde && hasta && sumarDias(desde, p) === hasta);

/** Una factura recibida ya se debe desde que llega; una propia empieza en borrador. */
const alEmpezar = (tipo: TipoFactura) => (tipo === "received" ? "Enviada" : "Borrador");

export function InvoiceModal({ abrir, ...resto }: Omit<Props, "abrir"> & { abrir: AbrirFactura | null }) {
  return abrir ? <Carga key={`${abrir.id}-${abrir.copia}`} abrir={abrir} {...resto} /> : null;
}

function Carga(props: Props) {
  const { carga, fallo, reintentar } = useDocumento(RUTA, props.abrir.id);
  if (carga) return <Formulario {...props} {...carga} />;
  return (
    <Ventana titulo="Factura" alCerrar={props.alCerrar}>
      {fallo ? <div className="p-6"><Fallo texto={fallo} reintentar={reintentar} /></div> : <Cargando />}
    </Ventana>
  );
}

function Formulario({ abrir, alCerrar, alGuardar, alCopiar, doc, ajustes }: Props & { doc: any; ajustes: any }) {
  const edita = !!abrir.id && !abrir.copia;
  const pdf = abrir.datos;
  const plazoDeSiempre = Number(ajustes.plazo_factura) || 0;
  const { items, perdidos } = doc ? renglonesDe(doc) : { items: pdf?.items ?? [RENGLON], perdidos: false };
  const form = useForm<Datos>({
    defaultValues: {
      type: doc?.type ?? abrir.tipo,
      number: (edita ? doc.number : pdf?.number) ?? "",
      third_party_id: String(doc?.third_party_id ?? pdf?.third_party_id ?? abrir.tercero ?? ""),
      issue_date: (edita ? doc.issue_date : pdf?.issue_date)?.slice(0, 10) ?? hoy(),
      due_date: (edita ? doc.due_date : pdf?.due_date)?.slice(0, 10) ?? sumarDias(hoy(), plazoDeSiempre),
      currency: doc?.currency ?? pdf?.currency ?? "COP",
      discount: doc?.discount || "",
      status: edita ? (doc.status === "Vencida" ? "Enviada" : doc.status) : pdf ? "Enviada" : alEmpezar(abrir.tipo),
      account_id: String(doc?.account_id ?? ""),
      concepto: doc?.concepto ?? "",
      retenciones: leerRetenciones(doc?.retenciones ?? []),
      trm: edita && doc.trm ? String(doc.trm) : "",
      clase: doc?.clase ?? "",
      medio_pago: doc?.medio_pago ?? "",
      cufe: edita ? (doc.cufe ?? "") : "",
      notes: doc?.notes ?? pdf?.notes ?? "",
      terms: doc ? (doc.terms ?? "") : pdf || abrir.tipo === "received" ? "" : (ajustes.condiciones_factura ?? ""),
      items,
    },
  });
  const { register, watch, setValue, setError, formState } = form;
  const { errors, isSubmitting, isDirty } = formState;
  const tipo = watch("type");
  const emitida = tipo === "emitted";
  const conPagos = edita && doc.paid > 0;
  const aMano = !edita || (!conPagos && [...FACTURA_A_MANO, "Vencida"].includes(doc.status));
  // Cambiar el valor o el cliente con pagos encima los dejaría pagando otra cosa.
  const anulada = edita && !perdidos && doc.status === "Anulada";
  const conNotas = edita && doc.notas > 0;
  const cerrada = anulada || ((conPagos || conNotas) && !perdidos);
  const plazo = plazoEntre(watch("issue_date"), watch("due_date"));

  const guardar = form.handleSubmit(async (d) => {
    try {
      const { number: numero, issue_date, due_date, notes, terms, account_id, cufe } = d;
      const datos = cerrada ? { number: numero, issue_date, due_date, notes, terms, account_id, cufe } : d;
      const { number } = (await pedir(edita ? `${RUTA}/${abrir.id}` : RUTA, { metodo: edita ? "PUT" : "POST", datos })) ?? {};
      avisar(edita ? "Factura guardada." : `Factura ${number} guardada.`);
      alGuardar(d.type);
      alCerrar();
    } catch (e) {
      setError("root", { message: mensajeDe(e) });
    }
  });

  const duplicar = (
    <button type="button" onClick={() => alCopiar(abrir.id!, tipo)} className="flex items-center justify-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-background">
      <Copy size={16} /> Duplicar
    </button>
  );

  return (
    <Ventana
      titulo={edita ? `Factura ${doc.number}` : `Nueva factura ${emitida ? "emitida" : "recibida"}`}
      detalle={
        pdf ? "Leída de un PDF: revisa los datos antes de guardar."
        : abrir.copia ? `Copia de ${doc.number}`
        : doc?.quote_number ? (
          <>
            {doc.quote_pct < 100 ? `Cobra el ${doc.quote_pct}% de la cotización ` : "Sale de la cotización "}
            <Link href={`/admin/accounting/cotizaciones?cotizacion=${doc.quote_id}`} className="font-medium text-primary underline underline-offset-4">{doc.quote_number}</Link>
          </>
        ) : undefined
      }
      cambios={isDirty || !!pdf}
      alCerrar={alCerrar}
    >
      <FormProvider {...form}>
        <form onSubmit={guardar}>
          <div className="pnl-hoja-cuerpo space-y-6 p-6">
            {perdidos && (
              <Fallo texto="Esta factura se quedó sin ítems por un error que ya está corregido. Dejé uno con su valor para que no se pierda: escribe la descripción y guarda." />
            )}
            {cerrada && (
              <Nota>
                {anulada
                  ? "Está anulada. Para cambiarla, recupérala desde la lista, filtrando por «Anulada»."
                  : conNotas ? "Tiene notas crédito, así que el cliente y los valores ya no se cambian." : "Ya tiene pagos, así que el cliente y los valores no se pueden cambiar. Si hay un error, quita primero los pagos."}
              </Nota>
            )}
            <fieldset disabled={anulada} className="min-w-0 space-y-6">
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              <fieldset disabled={cerrada} className="contents">
              <Tercero
                key={tipo}
                emitida={emitida}
                fijo={cerrada}
                valor={watch("third_party_id")}
                nombre={doc?.third_party_name}
                sugerido={pdf && tipo === abrir.tipo ? pdf.sugerido : null}
                error={errors.third_party_id?.message}
                alElegir={(id) => setValue("third_party_id", id, { shouldDirty: true, shouldValidate: true })}
              />
              </fieldset>
              <input type="hidden" {...register("third_party_id", { required: emitida ? "Elige un cliente." : "Elige un proveedor." })} />
              <Campo rotulo="Tipo">
                <select
                  {...register("type", {
                    // Los clientes y los proveedores son listas distintas: el elegido ya no sirve.
                    onChange: (e) => {
                      setValue("third_party_id", "");
                      setValue("clase", "");
                      if (!pdf) setValue("status", alEmpezar(e.target.value));
                    },
                  })}
                  disabled={edita || abrir.copia}
                  className={CAMPO}
                >
                  <option value="emitted">Emitida</option>
                  <option value="received">Recibida</option>
                </select>
              </Campo>
              <Campo rotulo="Número">
                <input {...register("number")} placeholder={emitida ? "Automático" : "El del proveedor"} className={CAMPO} />
              </Campo>
              <Campo rotulo="Fecha de emisión *" error={errors.issue_date?.message}>
                <input
                  type="date"
                  aria-invalid={!!errors.issue_date}
                  {...register("issue_date", {
                    required: "Falta la fecha.",
                    // El plazo se acordó en días: si cambia la emisión, el vencimiento se corre con ella.
                    onChange: (e) => plazo !== undefined && e.target.value && setValue("due_date", sumarDias(e.target.value, plazo)),
                  })}
                  className={CAMPO}
                />
              </Campo>
              <Campo rotulo="Plazo">
                <select
                  value={plazo ?? "otro"}
                  onChange={(e) => e.target.value !== "otro" && setValue("due_date", sumarDias(watch("issue_date") || hoy(), Number(e.target.value)), { shouldDirty: true, shouldValidate: true })}
                  className={CAMPO}
                >
                  {PLAZOS.map((p) => <option key={p} value={p}>{p ? `${p} días` : "De contado"}</option>)}
                  {plazo === undefined && <option value="otro">Otra fecha</option>}
                </select>
              </Campo>
              <Campo rotulo="Vence *" error={errors.due_date?.message}>
                <input
                  type="date"
                  aria-invalid={!!errors.due_date}
                  {...register("due_date", { required: "Falta la fecha.", validate: (v, d) => v >= d.issue_date || "Es anterior a la de emisión." })}
                  className={CAMPO}
                />
              </Campo>
              <Campo rotulo="Estado">
                {aMano ? (
                  <select {...register("status")} className={CAMPO}>
                    {FACTURA_A_MANO.map((e) => <option key={e} value={e}>{verEstado(e, !emitida)}</option>)}
                  </select>
                ) : (
                  <input value={doc.status} disabled className={CAMPO} />
                )}
              </Campo>
              <Campo rotulo="Moneda">
                <select {...register("currency")} disabled={cerrada} className={CAMPO}>{MONEDAS.map((m) => <option key={m}>{m}</option>)}</select>
              </Campo>
              {!emitida && <Categoria tipo="Egreso" valor={watch("account_id")} alElegir={(id) => setValue("account_id", id, { shouldDirty: true })} />}
            </div>
            <Renglones bloqueado={cerrada} />
            <Fiscal bloqueado={cerrada} guardada={edita && !!doc.concepto} />
            </fieldset>
          </div>
          {anulada ? (
            <div className="pnl-hoja-pie flex justify-end rounded-b-2xl border-t border-border bg-secondary/5 p-6">{duplicar}</div>
          ) : (
            <PieFormulario
              guardando={isSubmitting}
              texto="Guardar factura"
              error={errors.root?.message ?? (errors.items ? "Revisa los ítems: cada uno lleva descripción y cantidad." : undefined)}
              extra={edita && !isDirty && duplicar}
            />
          )}
        </form>
      </FormProvider>
    </Ventana>
  );
}
/* eslint-enable @typescript-eslint/no-explicit-any */
