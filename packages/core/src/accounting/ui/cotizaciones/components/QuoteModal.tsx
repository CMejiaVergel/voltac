"use client";

import * as React from "react";
import Link from "next/link";
import { FormProvider, useForm } from "react-hook-form";
import { Copy } from "lucide-react";
import { avisar, mensajeDe } from "../../../../dialogos";
import { hoy, sumarDias } from "../../../../fechas";
import { puedeAcceder } from "../../../../roles";
import { useSesion } from "../../../../sesion-cliente";
import { COTIZACION_A_MANO, MONEDAS, verEstado } from "../../../comun";
import { RENGLON, Renglones, renglonesDe, type DatosDocumento } from "../../documento/Renglones";
import { Tercero } from "../../documento/Tercero";
import { useDocumento } from "../../documento/useDocumento";
import { pedir } from "../../../../pedir";
import { CAMPO, Campo, Cargando, Fallo, Nota, PieFormulario, Ventana } from "../../../../piezas";

/** Qué cotización se abre. Sin `id` es nueva; con `copia`, nueva pero con los datos de otra. */
export interface AbrirCotizacion {
  id?: number;
  copia?: boolean;
  /** Para quién, cuando se viene de la ficha de un lead o de un cliente. */
  cliente?: string;
  /** De qué lead sale: «systems:12». */
  lead?: string;
}

interface Datos extends DatosDocumento {
  client_id: string;
  issue_date: string;
  expiry_date: string;
  status: string;
}

interface Props {
  abrir: AbrirCotizacion;
  alCerrar: () => void;
  alGuardar: () => void;
  alCopiar: (id: number) => void;
}

const RUTA = "/api/accounting/quotes";

export function QuoteModal({ abrir, ...resto }: Omit<Props, "abrir"> & { abrir: AbrirCotizacion | null }) {
  return abrir ? <Carga key={`${abrir.id}-${abrir.copia}-${abrir.cliente}`} abrir={abrir} {...resto} /> : null;
}

function Carga(props: Props) {
  const { carga, fallo, reintentar } = useDocumento(RUTA, props.abrir.id);
  if (carga) return <Formulario {...props} {...carga} />;
  return (
    <Ventana titulo="Cotización" alCerrar={props.alCerrar}>
      {fallo ? <div className="p-6"><Fallo texto={fallo} reintentar={reintentar} /></div> : <Cargando />}
    </Ventana>
  );
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function Formulario({ abrir, alCerrar, alGuardar, alCopiar, doc, ajustes }: Props & { doc: any; ajustes: any }) {
  const edita = !!abrir.id && !abrir.copia;
  const { items, perdidos } = doc ? renglonesDe(doc) : { items: [RENGLON], perdidos: false };
  const facturas: any[] = edita ? (doc.invoices ?? []) : [];
  const facturada = edita && (facturas.length > 0 || doc.status === "Convertida");
  // Lo que el cliente aceptó y ya se cobró no cambia por detrás.
  const cerrada = edita && !perdidos && (facturada || doc.status === "Anulada");
  const sesion = useSesion();
  const lead = abrir.lead ?? doc?.lead_ref;
  const form = useForm<Datos>({
    defaultValues: {
      client_id: String(doc?.client_id ?? abrir.cliente ?? ""),
      issue_date: edita ? doc.issue_date?.slice(0, 10) : hoy(),
      expiry_date: edita ? doc.expiry_date?.slice(0, 10) : sumarDias(hoy(), 30),
      currency: doc?.currency || "COP",
      discount: doc?.discount || "",
      // Vencida es una enviada a la que se le pasó la fecha: al ampliarla vuelve sola.
      status: !edita ? "Borrador" : doc.status === "Vencida" ? "Enviada" : doc.status,
      notes: doc?.notes ?? "",
      terms: doc ? (doc.terms ?? "") : (ajustes.condiciones_cotizacion ?? ""),
      items,
    },
  });
  const { register, watch, setValue, setError, formState } = form;
  const { errors, isSubmitting, isDirty } = formState;

  const guardar = form.handleSubmit(async (d) => {
    try {
      const { number } = (await pedir(edita ? `${RUTA}/${abrir.id}` : RUTA, { metodo: edita ? "PUT" : "POST", datos: { ...d, lead_ref: lead } })) ?? {};
      avisar(edita ? "Cotización guardada." : `Cotización ${number} creada.`);
      alGuardar();
      alCerrar();
    } catch (e) {
      setError("root", { message: mensajeDe(e) });
    }
  });

  const detalles = [
    abrir.copia && `Copia de ${doc.number}`,
    edita && doc.version > 1 && `Versión ${doc.version}`,
    lead &&
      (edita && sesion && puedeAcceder(sesion.rol, "/admin/leads") ? (
        <Link href={`/admin/leads?lead=${lead.split(":")[1]}`} className="font-medium text-primary underline underline-offset-4">Ver el lead</Link>
      ) : (
        "Viene de un lead"
      )),
  ].filter(Boolean);

  const duplicar = (
    <button type="button" onClick={() => alCopiar(abrir.id!)} className="flex items-center justify-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-background">
      <Copy size={16} /> Duplicar
    </button>
  );

  return (
    <Ventana
      titulo={edita ? `Cotización ${doc.number}` : "Nueva cotización"}
      detalle={detalles.length ? detalles.map((d, i) => <React.Fragment key={i}>{i > 0 && " · "}{d}</React.Fragment>) : undefined}
      cambios={isDirty}
      alCerrar={alCerrar}
    >
      <FormProvider {...form}>
        <form onSubmit={guardar}>
          <div className="pnl-hoja-cuerpo space-y-6 p-6">
            {perdidos && (
              <Fallo texto="Esta cotización se quedó sin ítems por un error que ya está corregido. Dejé uno con su valor para que no se pierda: escribe la descripción y guarda." />
            )}
            {cerrada && (
              <Nota>
                {doc.status === "Anulada" ? (
                  "Está anulada. Para cambiarla, recupérala desde la lista."
                ) : (
                  <>
                    Ya se facturó{facturas.length > 0 && " en "}
                    {facturas.map((f, i) => (
                      <React.Fragment key={f.id}>
                        {i > 0 && ", "}
                        <Link href={`/admin/accounting/facturacion?factura=${f.id}`} className="font-semibold text-primary underline underline-offset-4">{f.number}</Link>
                        {f.quote_pct < 100 && ` (${f.quote_pct}%)`}
                      </React.Fragment>
                    ))}
                    . Para ofrecer otra cosa, duplícala.
                  </>
                )}
              </Nota>
            )}
            <fieldset disabled={cerrada} className="min-w-0 space-y-6">
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              <Tercero
                emitida
                fijo={cerrada}
                valor={watch("client_id")}
                nombre={doc?.client_name}
                error={errors.client_id?.message}
                alElegir={(id) => setValue("client_id", id, { shouldDirty: true, shouldValidate: true })}
              />
              <input type="hidden" {...register("client_id", { required: "Elige un cliente." })} />
              <Campo rotulo="Estado">
                {facturada || cerrada ? (
                  <input value={verEstado(doc.status)} disabled className={CAMPO} />
                ) : (
                  <select {...register("status")} className={CAMPO}>
                    {COTIZACION_A_MANO.map((e) => <option key={e}>{e}</option>)}
                  </select>
                )}
              </Campo>
              <Campo rotulo="Moneda">
                <select {...register("currency")} className={CAMPO}>{MONEDAS.map((m) => <option key={m}>{m}</option>)}</select>
              </Campo>
              <Campo rotulo="Fecha de emisión *" error={errors.issue_date?.message}>
                <input type="date" aria-invalid={!!errors.issue_date} {...register("issue_date", { required: "Falta la fecha." })} className={CAMPO} />
              </Campo>
              <Campo rotulo="Válida hasta *" error={errors.expiry_date?.message}>
                <input
                  type="date"
                  aria-invalid={!!errors.expiry_date}
                  {...register("expiry_date", {
                    required: "Falta la fecha.",
                    validate: (v, d) => v >= d.issue_date || "Es anterior a la de emisión.",
                  })}
                  className={CAMPO}
                />
              </Campo>
            </div>
            <Renglones bloqueado={cerrada} />
            </fieldset>
          </div>
          {cerrada ? (
            <div className="pnl-hoja-pie flex justify-end rounded-b-2xl border-t border-border bg-secondary/5 p-6">{duplicar}</div>
          ) : (
            <PieFormulario
              guardando={isSubmitting}
              texto="Guardar cotización"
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
