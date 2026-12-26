"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { avisar, mensajeDe } from "../../../../dialogos";
import { pedir } from "../../../../pedir";
import { CAMPO, Campo, PieFormulario, Ventana } from "../../../../piezas";

export interface Ficha {
  id: number;
  name: string;
  document_type: string | null;
  document_number: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  notes: string | null;
  tax_regime?: string | null;
  category?: string | null;
  bank_account?: string | null;
  is_active: number;
}

const DOCUMENTOS = ["NIT", "CC", "CE", "Pasaporte"];
const REGIMENES = ["Responsable de IVA", "No Responsable de IVA", "Régimen Simple"];

type Datos = Record<"name" | "document_type" | "document_number" | "email" | "phone" | "address" | "tax_regime" | "category" | "bank_account" | "notes", string>;

/** Crear o editar un cliente o un proveedor. Son la misma ficha; cambian dos campos. */
export function ThirdPartyModal({ proveedor, ficha, alCerrar, alGuardar }: { proveedor: boolean; ficha?: Ficha; alCerrar: () => void; alGuardar: (id: number) => void }) {
  const ruta = `/api/accounting/${proveedor ? "suppliers" : "clients"}`;
  const rotulo = proveedor ? "proveedor" : "cliente";
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<Datos>({
    defaultValues: {
      name: ficha?.name ?? "",
      document_type: ficha?.document_type || "NIT",
      document_number: ficha?.document_number ?? "",
      email: ficha?.email ?? "",
      phone: ficha?.phone ?? "",
      address: ficha?.address ?? "",
      tax_regime: ficha?.tax_regime ?? "",
      category: ficha?.category ?? "",
      bank_account: ficha?.bank_account ?? "",
      notes: ficha?.notes ?? "",
    },
  });

  const guardar = handleSubmit(async (d) => {
    try {
      const creado = await pedir(ficha ? `${ruta}/${ficha.id}` : ruta, { metodo: ficha ? "PUT" : "POST", datos: d });
      avisar(ficha ? "Cambios guardados." : `${proveedor ? "Proveedor" : "Cliente"} creado.`);
      alGuardar(ficha?.id ?? creado.id);
      alCerrar();
    } catch (e) {
      setError("root", { message: mensajeDe(e) });
    }
  });

  // Los valores viejos que ya no están en la lista se siguen mostrando.
  const con = (lista: string[], actual?: string | null) => (actual && !lista.includes(actual) ? [...lista, actual] : lista);

  return (
    <Ventana titulo={ficha ? `Editar ${rotulo}` : `Nuevo ${rotulo}`} cambios={isDirty} ancho="max-w-2xl" alCerrar={alCerrar}>
      <form onSubmit={guardar} noValidate>
        <div className="pnl-hoja-cuerpo p-6">
          <div className="grid grid-cols-2 gap-4">
            <Campo rotulo="Nombre o razón social *" className="col-span-2" error={errors.name?.message}>
              <input {...register("name", { validate: (v) => v.trim().length > 1 || "Escribe el nombre." })} aria-invalid={!!errors.name} className={CAMPO} />
            </Campo>
            <Campo rotulo="Tipo de documento">
              <select {...register("document_type")} className={CAMPO}>
                {con(DOCUMENTOS, ficha?.document_type).map((d) => <option key={d}>{d}</option>)}
              </select>
            </Campo>
            <Campo rotulo="Número">
              <input {...register("document_number")} className={CAMPO} />
            </Campo>
            <Campo rotulo="Correo" className="col-span-2 sm:col-span-1" error={errors.email?.message}>
              <input type="email" {...register("email", { validate: (v) => !v || /^\S+@\S+\.\S+$/.test(v) || "Revisa el correo." })} aria-invalid={!!errors.email} className={CAMPO} />
            </Campo>
            <Campo rotulo="Teléfono" className="col-span-2 sm:col-span-1">
              <input type="tel" {...register("phone")} className={CAMPO} />
            </Campo>
            <Campo rotulo="Dirección" className="col-span-2">
              <input {...register("address")} className={CAMPO} />
            </Campo>
            {proveedor ? (
              <>
                <Campo rotulo="Qué te vende" className="col-span-2 sm:col-span-1">
                  <input {...register("category")} placeholder="Internet, equipos, arriendo…" className={CAMPO} />
                </Campo>
                <Campo rotulo="Cuenta bancaria" className="col-span-2 sm:col-span-1">
                  <input {...register("bank_account")} placeholder="Banco, tipo y número" className={CAMPO} />
                </Campo>
              </>
            ) : (
              <Campo rotulo="Régimen tributario" className="col-span-2">
                <select {...register("tax_regime")} className={CAMPO}>
                  <option value="">Sin definir</option>
                  {con(REGIMENES, ficha?.tax_regime).map((r) => <option key={r}>{r}</option>)}
                </select>
              </Campo>
            )}
            <Campo rotulo="Notas" className="col-span-2">
              <textarea {...register("notes")} rows={3} className={CAMPO} />
            </Campo>
          </div>
        </div>
        <PieFormulario guardando={isSubmitting} texto="Guardar" error={errors.root?.message} />
      </form>
    </Ventana>
  );
}
