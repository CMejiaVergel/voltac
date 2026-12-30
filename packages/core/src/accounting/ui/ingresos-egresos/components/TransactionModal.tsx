"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { ArrowLeftRight, Copy, TrendingDown, TrendingUp } from "lucide-react";
import { avisar, mensajeDe } from "../../../../dialogos";
import { hoy } from "../../../../fechas";
import { cn } from "../../../../utils";
import { ESTADOS_MOVIMIENTO, MEDIOS_PAGO, MONEDAS } from "../../../comun";
import type { Banco } from "./Bancos";
import { Categoria } from "../../Categoria";
import { pedir } from "../../../../pedir";
import { CAMPO, Campo, PieFormulario, Ventana } from "../../../../piezas";

export type TipoMovimiento = "Ingreso" | "Egreso" | "Traslado";

export interface Movimiento {
  id: number;
  type: TipoMovimiento;
  date: string;
  amount: number;
  currency: string;
  account_id: number | null;
  account_name: string | null;
  description: string;
  payment_method: string;
  status: string;
  notes: string | null;
  banco_id: number | null;
  banco: string | null;
  banco_destino: number | null;
  banco_a: string | null;
  trm: number | null;
  tercero_ref: string | null;
  /** La factura de cuyo pago nació, si nació de uno. */
  reference_type: string | null;
  invoice_id: number | null;
  invoice_number: string | null;
  invoice_type: string | null;
}

/** Sin `de` es nuevo; con `copia`, nuevo con los datos de otro: el arriendo de cada mes. */
export interface AbrirMovimiento {
  tipo: TipoMovimiento;
  de?: Movimiento;
  copia?: boolean;
}

interface Datos {
  type: TipoMovimiento;
  date: string;
  amount: string;
  currency: string;
  account_id: string;
  description: string;
  payment_method: string;
  status: string;
  notes: string;
  banco_id: string;
  banco_destino: string;
  trm: string;
  tercero_ref: string;
}

const RUTA = "/api/accounting/transactions";

export function TransactionModal({ abrir, bancos, alCerrar, alGuardar, alCopiar }: { abrir: AbrirMovimiento; bancos: Banco[]; alCerrar: () => void; alGuardar: () => void; alCopiar: (m: Movimiento) => void }) {
  const { de, copia } = abrir;
  const edita = !!de && !copia;
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<Datos>({
    defaultValues: {
      type: abrir.tipo,
      date: edita ? de.date.slice(0, 10) : hoy(),
      amount: de ? String(de.amount) : "",
      currency: de?.currency ?? "COP",
      account_id: String(de?.account_id ?? ""),
      description: de?.description ?? "",
      payment_method: de?.payment_method ?? MEDIOS_PAGO[0],
      status: edita && ESTADOS_MOVIMIENTO.includes(de.status) ? de.status : "Completado",
      notes: de?.notes ?? "",
      banco_id: String(de?.banco_id ?? bancos.find((b) => b.activa)?.id ?? ""),
      banco_destino: String(de?.banco_destino ?? ""),
      trm: edita && de.trm ? String(de.trm) : "",
      tercero_ref: de?.tercero_ref ?? "",
    },
  });
  const tipo = watch("type");
  const medio = watch("payment_method");
  const moneda = watch("currency");
  const traslado = tipo === "Traslado";
  const [terceros, setTerceros] = React.useState<{ ref: string; nombre: string }[]>([]);
  React.useEffect(() => {
    const de = (ruta: string, letra: string) => pedir<{ id: number; name: string; is_active: number }[]>(`/api/accounting/${ruta}`).then((l) => l.filter((t) => t.is_active).map((t) => ({ ref: `${letra}:${t.id}`, nombre: `${t.name}${letra === "s" ? " (proveedor)" : ""}` })), () => []);
    void Promise.all([de("clients", "c"), de("suppliers", "s")]).then((l) => {
      const actual = watch("tercero_ref");
      setTerceros(l.flat());
      setValue("tercero_ref", actual);
    });
  }, [setValue, watch]);
  React.useEffect(() => {
    if (!edita && !watch("banco_id") && bancos.length) setValue("banco_id", String(bancos.find((b) => b.activa)?.id ?? ""));
  }, [bancos, edita, setValue, watch]);
  const cuentas = bancos.filter((b) => b.activa || [String(b.id)].includes(watch("banco_id"))).map((b) => <option key={b.id} value={b.id}>{b.nombre}</option>);

  const guardar = handleSubmit(async (d) => {
    try {
      await pedir(edita ? `${RUTA}/${de.id}` : RUTA, { metodo: edita ? "PUT" : "POST", datos: d });
      avisar(edita ? "Movimiento guardado." : `${d.type} registrado.`);
      alGuardar();
      alCerrar();
    } catch (e) {
      setError("root", { message: mensajeDe(e) });
    }
  });

  return (
    <Ventana titulo={`${edita ? "Editar" : "Registrar"} ${tipo.toLowerCase()}`} detalle={copia ? `Copia de «${de?.description}»` : undefined} cambios={isDirty} ancho="max-w-xl" alCerrar={alCerrar}>
      <form onSubmit={guardar}>
        <div className="pnl-hoja-cuerpo space-y-4 p-6">
          <div className="flex overflow-hidden rounded-xl border border-border">
            {(["Ingreso", "Egreso", "Traslado"] as const).map((t) => (
              <label
                key={t}
                className={cn(
                  "flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 text-sm font-semibold transition-colors has-focus-visible:ring-2 has-focus-visible:ring-inset has-focus-visible:ring-primary",
                  tipo === t ? (t === "Ingreso" ? "bg-green-600 text-white" : t === "Egreso" ? "bg-red-600 text-white" : "bg-secondary text-white") : "text-muted-foreground hover:bg-secondary/5",
                )}
              >
                {/* Una categoría de gastos no sirve para un ingreso. */}
                <input type="radio" value={t} {...register("type", { onChange: () => setValue("account_id", "") })} className="sr-only" />
                {t === "Ingreso" ? <TrendingUp size={16} /> : t === "Egreso" ? <TrendingDown size={16} /> : <ArrowLeftRight size={16} />} {t === "Ingreso" ? "Entró" : t === "Egreso" ? "Salió" : "Traslado"}
              </label>
            ))}
          </div>

          {traslado && <p className="text-sm text-muted-foreground">Pasar plata entre tus propias cuentas: no es ingreso ni gasto.</p>}
          <Campo rotulo={traslado ? "Concepto" : "Concepto *"} error={errors.description?.message}>
            <input {...register("description", { validate: (v, d) => d.type === "Traslado" || !!v.trim() || "Escribe el concepto." })} aria-invalid={!!errors.description} placeholder={traslado ? "Traslado entre cuentas" : tipo === "Ingreso" ? "Qué te pagaron" : "Qué pagaste"} className={CAMPO} />
          </Campo>
          <div className="grid grid-cols-2 gap-4">
            <Campo rotulo="Valor *" error={errors.amount?.message}>
              <input type="number" inputMode="decimal" step="any" min="0" placeholder="0" {...register("amount", { validate: (v) => Number(v) > 0 || "Escribe cuánto fue." })} aria-invalid={!!errors.amount} onWheel={(e) => e.currentTarget.blur()} className={CAMPO} />
            </Campo>
            <Campo rotulo="Moneda">
              <select {...register("currency")} className={CAMPO}>{MONEDAS.map((m) => <option key={m}>{m}</option>)}</select>
            </Campo>
            <Campo rotulo="Fecha *" error={errors.date?.message}>
              <input
                type="date"
                {...register("date", {
                  required: "Falta la fecha.",
                  // Una fecha que no ha llegado es algo por pagar, no algo pagado.
                  onChange: (e) => e.target.value > hoy() && setValue("status", "Pendiente"),
                  validate: (v, d) => d.status === "Pendiente" || v <= hoy() || "Todavía no llega: déjalo pendiente.",
                })}
                aria-invalid={!!errors.date}
                className={CAMPO}
              />
            </Campo>
            <Campo rotulo="Estado">
              <select {...register("status")} className={CAMPO}>{ESTADOS_MOVIMIENTO.map((e) => <option key={e}>{e}</option>)}</select>
            </Campo>
            <Campo rotulo={tipo === "Ingreso" ? "Entró a" : "Salió de"}>
              <select {...register("banco_id")} className={CAMPO}>{cuentas}</select>
            </Campo>
            {traslado && (
              <Campo rotulo="Entró a">
                <select {...register("banco_destino")} className={CAMPO}><option value="">Elegir…</option>{cuentas}</select>
              </Campo>
            )}
            {moneda !== "COP" && (
              <Campo rotulo={`Pesos por cada ${moneda}`}>
                <input type="number" inputMode="decimal" step="any" min="0" {...register("trm")} onWheel={(e) => e.currentTarget.blur()} className={CAMPO} />
              </Campo>
            )}
            {!traslado && <Categoria tipo={tipo} valor={watch("account_id")} alElegir={(id) => setValue("account_id", id, { shouldDirty: true })} />}
            {!traslado && (
              <Campo rotulo={tipo === "Ingreso" ? "De quién" : "A quién"}>
                <select {...register("tercero_ref")} className={CAMPO}>
                  <option value="">Sin definir</option>
                  {terceros.map((t) => <option key={t.ref} value={t.ref}>{t.nombre}</option>)}
                </select>
              </Campo>
            )}
            <Campo rotulo="Medio de pago">
              <select {...register("payment_method")} className={CAMPO}>
                {[...new Set([...MEDIOS_PAGO, medio].filter(Boolean))].map((m) => <option key={m}>{m}</option>)}
              </select>
            </Campo>
          </div>
          <Campo rotulo="Notas">
            <textarea {...register("notes")} rows={2} className={CAMPO} />
          </Campo>
        </div>
        <PieFormulario
          guardando={isSubmitting}
          texto="Guardar"
          error={errors.root?.message}
          extra={
            edita && !isDirty && (
              <button type="button" onClick={() => alCopiar(de)} className="flex items-center justify-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-background">
                <Copy size={16} /> Repetir hoy
              </button>
            )
          }
        />
      </form>
    </Ventana>
  );
}
