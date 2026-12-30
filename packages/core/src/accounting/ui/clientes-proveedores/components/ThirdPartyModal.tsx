"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { RESPONSABILIDADES, digito, responsabilidades } from "../../../impuestos";
import { SoltarArchivo } from "../../SoltarArchivo";
import { deRut, subirRut, type RutLeido } from "./rut";
import { avisar, mensajeDe } from "../../../../dialogos";
import { pedir } from "../../../../pedir";
import { CAMPO, Campo, Nota, PieFormulario, Ventana } from "../../../../piezas";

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
  dv?: string | null;
  persona?: string | null;
  responsabilidades?: string | null;
  ciudad?: string | null;
  municipio?: string | null;
  ciiu?: string | null;
  contacto?: string | null;
  is_active: number;
}

const DOCUMENTOS = ["NIT", "CC", "CE", "Pasaporte"];
/** Las que cambian una factura. Las demás del RUT se guardan igual. */
const MARCAR = ["48", "49", "05", "07", "09", "13", "15", "47", "52"];

type Datos = Record<"name" | "document_type" | "document_number" | "dv" | "persona" | "responsabilidades" | "ciudad" | "municipio" | "ciiu" | "contacto" | "email" | "phone" | "address" | "category" | "bank_account" | "notes", string>;

/** Crear o editar un cliente o un proveedor. Son la misma ficha; cambian dos campos. */
export function ThirdPartyModal({ proveedor, ficha, leido, alCerrar, alGuardar }: { proveedor: boolean; ficha?: Ficha; leido?: RutLeido; alCerrar: () => void; alGuardar: (id: number) => void }) {
  const ruta = `/api/accounting/${proveedor ? "suppliers" : "clients"}`;
  const rotulo = proveedor ? "proveedor" : "cliente";
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    watch,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<Datos>({
    defaultValues: {
      name: ficha?.name ?? "",
      document_type: ficha?.document_type || "NIT",
      document_number: ficha?.document_number ?? "",
      email: ficha?.email ?? "",
      phone: ficha?.phone ?? "",
      address: ficha?.address ?? "",
      dv: ficha?.dv ?? "",
      persona: ficha?.persona ?? "",
      responsabilidades: ficha?.responsabilidades ?? "",
      ciudad: ficha?.ciudad ?? "",
      municipio: ficha?.municipio ?? "",
      ciiu: ficha?.ciiu ?? "",
      contacto: ficha?.contacto ?? "",
      category: ficha?.category ?? "",
      bank_account: ficha?.bank_account ?? "",
      notes: ficha?.notes ?? "",
      ...(leido ? deRut(leido) : {}),
    },
  });
  const [revisar, setRevisar] = React.useState<string[]>(leido?.revisar ?? []);
  const [leyendo, setLeyendo] = React.useState(false);
  const [ambos, setAmbos] = React.useState(false);
  const marcadas = responsabilidades(watch("responsabilidades"));
  const esNit = watch("document_type") === "NIT";

  const traer = async (archivo: File) => {
    setLeyendo(true);
    try {
      const r = await subirRut(archivo);
      const suyo = proveedor ? r.proveedor : r.cliente;
      if (suyo && suyo.id !== ficha?.id) throw new Error(`Ese NIT ya es de ${suyo.name}.`);
      for (const [campo, v] of Object.entries(deRut(r))) if (v) setValue(campo as keyof Datos, v, { shouldDirty: true, shouldValidate: true });
      setRevisar(r.revisar);
      avisar("RUT leído. Revisa los datos y guarda.");
    } catch (e) {
      avisar(mensajeDe(e), "mal");
    } finally {
      setLeyendo(false);
    }
  };
  const alternar = (c: string) => {
    let nuevas = marcadas.includes(c) ? marcadas.filter((x) => x !== c) : [...marcadas, c];
    // Se cobra IVA o no se cobra: una apaga la otra.
    if (nuevas.includes(c) && (c === "48" || c === "49")) nuevas = nuevas.filter((x) => x !== (c === "48" ? "49" : "48"));
    setValue("responsabilidades", nuevas.sort().join(","), { shouldDirty: true });
  };

  const guardar = handleSubmit(async (d) => {
    try {
      const creado = await pedir(ficha ? `${ruta}/${ficha.id}` : ruta, { metodo: ficha ? "PUT" : "POST", datos: d });
      avisar(ficha ? "Cambios guardados." : `${proveedor ? "Proveedor" : "Cliente"} creado.`);
      // La misma empresa puede comprarte y venderte: son dos fichas con los mismos datos.
      if (ambos) await pedir(`/api/accounting/${proveedor ? "clients" : "suppliers"}`, { metodo: "POST", datos: d }).catch((e) => avisar(mensajeDe(e), "mal"));
      alGuardar(ficha?.id ?? creado.id);
      alCerrar();
    } catch (e) {
      setError("root", { message: mensajeDe(e) });
    }
  });

  // Los valores viejos que ya no están en la lista se siguen mostrando.
  const con = (lista: string[], actual?: string | null) => (actual && !lista.includes(actual) ? [...lista, actual] : lista);

  return (
    <Ventana titulo={ficha ? `Editar ${rotulo}` : `Nuevo ${rotulo}`} cambios={isDirty || !!leido} ancho="max-w-2xl" alCerrar={alCerrar}>
      <form onSubmit={guardar} noValidate>
        <div className="pnl-hoja-cuerpo space-y-5 p-6">
          <SoltarArchivo titulo={ficha ? "Actualizar con el RUT" : "Suelta aquí el RUT y se llena solo"} pista="El PDF que se descarga de la DIAN. No se guarda el archivo." acepta="application/pdf,.pdf" ocupado={leyendo} alElegir={(f) => void traer(f)} />
          {revisar.length > 0 && <Nota>{revisar.join(" ")}</Nota>}
          <div className="grid grid-cols-2 gap-4">
            <Campo rotulo="Nombre o razón social *" className="col-span-2" error={errors.name?.message}>
              <input {...register("name", { validate: (v) => v.trim().length > 1 || "Escribe el nombre." })} aria-invalid={!!errors.name} className={CAMPO} />
            </Campo>
            <Campo rotulo="Tipo de documento">
              <select {...register("document_type")} className={CAMPO}>
                {con(DOCUMENTOS, ficha?.document_type).map((d) => <option key={d}>{d}</option>)}
              </select>
            </Campo>
            <div className="flex gap-2">
              <Campo rotulo="Número" className="flex-1">
                <input {...register("document_number", { onBlur: (e) => esNit && /^\d{9}$/.test(e.target.value.trim()) && setValue("dv", String(digito(e.target.value) ?? "")) })} inputMode={esNit ? "numeric" : undefined} className={CAMPO} />
              </Campo>
              {esNit && (
                <Campo rotulo="DV" className="w-16">
                  <input {...register("dv")} inputMode="numeric" maxLength={1} title="Dígito de verificación; se calcula solo" className={CAMPO} />
                </Campo>
              )}
            </div>
            <Campo rotulo="Correo" className="col-span-2 sm:col-span-1" error={errors.email?.message}>
              <input type="email" {...register("email", { validate: (v) => !v || /^\S+@\S+\.\S+$/.test(v) || "Revisa el correo." })} aria-invalid={!!errors.email} className={CAMPO} />
            </Campo>
            <Campo rotulo="Teléfono" className="col-span-2 sm:col-span-1">
              <input type="tel" {...register("phone")} className={CAMPO} />
            </Campo>
            <Campo rotulo="Persona de contacto" className="col-span-2 sm:col-span-1">
              <input {...register("contacto")} className={CAMPO} />
            </Campo>
            <Campo rotulo="Ciudad" className="col-span-2 sm:col-span-1">
              <input {...register("ciudad")} className={CAMPO} />
            </Campo>
            <Campo rotulo="Dirección" className="col-span-2">
              <input {...register("address")} className={CAMPO} />
            </Campo>
            <fieldset className="col-span-2 rounded-xl border border-border p-4">
              <legend className="px-1 text-sm font-semibold">Para la DIAN</legend>
              <p className="mb-3 text-xs text-muted-foreground">De esto depende si lleva IVA y qué retenciones tocan. Está en la casilla 53 del RUT.</p>
              <Campo rotulo="Es">
                <select {...register("persona")} className={CAMPO}>
                  <option value="">Sin definir</option>
                  <option value="juridica">Empresa (persona jurídica)</option>
                  <option value="natural">Persona natural</option>
                </select>
              </Campo>
              <div className="mt-3 grid gap-x-4 sm:grid-cols-2">
                {MARCAR.map((c) => (
                  <label key={c} className="flex min-h-10 items-center gap-2.5 text-sm">
                    <input type="checkbox" checked={marcadas.includes(c)} onChange={() => alternar(c)} className="h-4 w-4 shrink-0" />
                    <span><span className="tabular-nums text-muted-foreground">{c}</span> {RESPONSABILIDADES[c]}</span>
                  </label>
                ))}
              </div>
              <div className="mt-3 grid grid-cols-2 gap-4">
                <Campo rotulo="Actividad (CIIU)"><input {...register("ciiu")} inputMode="numeric" className={CAMPO} /></Campo>
                <Campo rotulo="Código del municipio"><input {...register("municipio")} inputMode="numeric" placeholder="11001" className={CAMPO} /></Campo>
              </div>
            </fieldset>
            {proveedor && (
              <>
                <Campo rotulo="Qué te vende" className="col-span-2 sm:col-span-1">
                  <input {...register("category")} placeholder="Internet, equipos, arriendo…" className={CAMPO} />
                </Campo>
                <Campo rotulo="Cuenta bancaria" className="col-span-2 sm:col-span-1">
                  <input {...register("bank_account")} placeholder="Banco, tipo y número" className={CAMPO} />
                </Campo>
              </>
            )}
            <Campo rotulo="Notas" className="col-span-2">
              <textarea {...register("notes")} rows={3} className={CAMPO} />
            </Campo>
            {!ficha && (
              <label className="col-span-2 flex min-h-11 items-center gap-3 text-sm">
                <input type="checkbox" checked={ambos} onChange={(e) => setAmbos(e.target.checked)} className="h-4 w-4 shrink-0" />
                También es {proveedor ? "cliente" : "proveedor"}
              </label>
            )}
          </div>
        </div>
        <PieFormulario guardando={isSubmitting} texto="Guardar" error={errors.root?.message} />
      </form>
    </Ventana>
  );
}
