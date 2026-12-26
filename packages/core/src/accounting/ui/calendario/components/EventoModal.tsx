"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { Trash2 } from "lucide-react";
import { avisar, confirmar, mensajeDe } from "../../../../dialogos";
import { PRIORIDADES, REPETICIONES } from "../../../comun";
import { pedir } from "../../../../pedir";
import { CAMPO, Campo, PieFormulario, Ventana } from "../../../../piezas";

export interface Evento {
  id: number | string;
  title: string;
  type: string;
  date: string;
  time?: string | null;
  description?: string | null;
  priority?: string | null;
  recurrence?: string | null;
  /** Lo que sale solo de una factura, una cotización o un movimiento. */
  virtual?: boolean;
  href?: string;
  tercero?: string | null;
  valor?: number;
  currency?: string;
}

/** Los que se pueden anotar. Los cobros y las cotizaciones salen solos de sus documentos. */
export const TIPOS_PROPIOS: [string, string][] = [
  ["Recordatorio", "Recordatorio"],
  ["Tributario", "Impuestos"],
  ["Pago", "Pago"],
  ["Reunión", "Reunión"],
  ["general", "Otro"],
];

const RUTA = "/api/accounting/calendar";

export function EventoModal({ evento, dia, alCerrar, alGuardar }: { evento?: Evento; dia: string; alCerrar: () => void; alGuardar: () => void }) {
  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({
    defaultValues: {
      title: evento?.title ?? "",
      type: evento?.type ?? "Recordatorio",
      date: evento?.date.slice(0, 10) ?? dia,
      time: evento?.time ?? "",
      priority: evento?.priority ?? "Media",
      recurrence: evento?.recurrence ?? "none",
      description: evento?.description ?? "",
    },
  });
  const tributario = watch("type") === "Tributario";

  const guardar = handleSubmit(async (d) => {
    try {
      await pedir(evento ? `${RUTA}/${evento.id}` : RUTA, { metodo: evento ? "PUT" : "POST", datos: d });
      avisar(evento ? "Evento guardado." : "Evento anotado.");
      alGuardar();
      alCerrar();
    } catch (e) {
      setError("root", { message: mensajeDe(e) });
    }
  });

  const borrar = async () => {
    const repite = evento!.recurrence && evento!.recurrence !== "none";
    const hecho = await confirmar({
      titulo: `¿Borrar «${evento!.title}»?`,
      texto: repite ? "Se borran también todas sus repeticiones." : undefined,
      aceptar: "Borrar",
      peligro: true,
      hacer: async () => void (await pedir(`${RUTA}/${evento!.id}`, { metodo: "DELETE" })),
    });
    if (!hecho) return;
    avisar("Evento borrado.");
    alGuardar();
    alCerrar();
  };

  return (
    <Ventana titulo={evento ? "Editar evento" : "Nuevo evento"} cambios={isDirty} ancho="max-w-md" alCerrar={alCerrar}>
      <form onSubmit={guardar}>
        <div className="pnl-hoja-cuerpo grid grid-cols-2 gap-4 p-6">
          <Campo rotulo="Título *" className="col-span-2" error={errors.title?.message}>
            <input {...register("title", { validate: (v) => !!v.trim() || "Escribe el título." })} aria-invalid={!!errors.title} placeholder="Declaración de IVA" className={CAMPO} />
          </Campo>
          <Campo rotulo="Tipo">
            <select {...register("type")} className={CAMPO}>{TIPOS_PROPIOS.map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}</select>
          </Campo>
          <Campo rotulo="Prioridad">
            {tributario ? (
              // Un plazo con la DIAN no es de prioridad media.
              <input value="Alta" disabled className={CAMPO} />
            ) : (
              <select {...register("priority")} className={CAMPO}>{PRIORIDADES.map((p) => <option key={p}>{p}</option>)}</select>
            )}
          </Campo>
          <Campo rotulo="Fecha *" error={errors.date?.message}>
            <input type="date" {...register("date", { required: "Falta la fecha." })} aria-invalid={!!errors.date} className={CAMPO} />
          </Campo>
          <Campo rotulo="Hora">
            <input type="time" {...register("time")} className={CAMPO} />
          </Campo>
          <Campo rotulo="Se repite" className="col-span-2">
            <select {...register("recurrence")} className={CAMPO}>
              {Object.entries(REPETICIONES).map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}
            </select>
          </Campo>
          <Campo rotulo="Detalle" className="col-span-2">
            <textarea {...register("description")} rows={3} className={CAMPO} />
          </Campo>
        </div>
        <PieFormulario
          guardando={isSubmitting}
          texto="Guardar"
          error={errors.root?.message}
          extra={
            evento && (
              <button type="button" onClick={() => void borrar()} className="flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-destructive hover:bg-destructive/10">
                <Trash2 size={16} /> Borrar
              </button>
            )
          }
        />
      </form>
    </Ventana>
  );
}
