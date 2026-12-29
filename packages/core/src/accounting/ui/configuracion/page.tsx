"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { Eye, EyeOff, Loader2, Pencil, Plus } from "lucide-react";
import { avisar, mensajeDe, preguntar } from "../../../dialogos";
import { cn } from "../../../utils";
import type { AjustesEmpresa, Empresa } from "../../empresa";
import { pedir } from "../../../pedir";
import { BotonIcono, CAMPO, Campo, Cargando, Fallo } from "../../../piezas";

interface Cuenta {
  id: number;
  code: string;
  name: string;
  type: string;
  is_active: number;
}

const TARJETA = "rounded-xl border border-border bg-background p-5 shadow-sm";
const CUENTAS = "/api/accounting/accounts";

function DatosEmpresa({ empresa }: { empresa: Empresa }) {
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<AjustesEmpresa>({ defaultValues: empresa });

  const guardar = handleSubmit(async (d) => {
    try {
      reset(await pedir<Empresa>("/api/accounting/settings", { metodo: "PUT", datos: d }));
      avisar("Guardado. Los próximos documentos salen así.");
    } catch (e) {
      setError("root", { message: mensajeDe(e) });
    }
  });

  return (
    <form onSubmit={guardar} className={cn(TARJETA, "space-y-4")}>
      <div>
        <h3 className="font-semibold text-foreground">Lo que sale en cotizaciones y facturas</h3>
        <p className="mt-1 text-sm text-muted-foreground">Van a nombre de {empresa.razon}, NIT {empresa.nit}.</p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Campo rotulo="Correo"><input type="email" {...register("correo")} className={CAMPO} /></Campo>
        <Campo rotulo="Teléfono"><input type="tel" {...register("telefono")} className={CAMPO} /></Campo>
        <Campo rotulo="Dirección"><input {...register("direccion")} className={CAMPO} /></Campo>
        <Campo rotulo="Días para pagar una factura"><input type="number" inputMode="numeric" min="0" max="365" {...register("plazo_factura")} className={CAMPO} /></Campo>
        <Campo rotulo="Condiciones de siempre en las cotizaciones">
          <textarea rows={5} {...register("condiciones_cotizacion")} placeholder="Forma de pago, tiempos de entrega, garantía…" className={CAMPO} />
        </Campo>
        <Campo rotulo="Condiciones de siempre en las facturas">
          <textarea rows={5} {...register("condiciones_factura")} placeholder="Banco y número de cuenta donde te consignan" className={CAMPO} />
        </Campo>
      </div>
      {errors.root && <Fallo texto={errors.root.message!} />}
      <div className="flex justify-end">
        <button type="submit" disabled={isSubmitting || !isDirty} className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-sm font-semibold text-white transition-colors hover:bg-primary/90 disabled:opacity-60">
          {isSubmitting && <Loader2 size={16} className="animate-spin" />} Guardar
        </button>
      </div>
    </form>
  );
}

function Categorias() {
  const [cuentas, setCuentas] = React.useState<Cuenta[] | null>(null);
  const [fallo, setFallo] = React.useState("");
  const [nueva, setNueva] = React.useState({ code: "", name: "", type: "Egreso" });
  const [guardando, setGuardando] = React.useState(false);

  const cargar = React.useCallback(() => pedir<Cuenta[]>(`${CUENTAS}?todas`).then(setCuentas, (e) => setFallo(mensajeDe(e))), []);
  React.useEffect(() => void cargar(), [cargar]);

  const crear = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    setFallo("");
    try {
      await pedir(CUENTAS, { metodo: "POST", datos: nueva });
      avisar(`Categoría «${nueva.name}» creada.`);
      setNueva({ ...nueva, code: "", name: "" });
      await cargar();
    } catch (error) {
      setFallo(mensajeDe(error));
    } finally {
      setGuardando(false);
    }
  };

  const renombrar = (c: Cuenta) =>
    preguntar({
      titulo: `Cambiar el nombre de la ${c.code}`,
      aceptar: "Guardar",
      campo: { etiqueta: "Nombre", valor: c.name },
      hacer: async (name) => {
        await pedir(CUENTAS, { metodo: "PUT", datos: { id: c.id, name } });
        await cargar();
      },
    });

  const alternar = async (c: Cuenta) => {
    try {
      await pedir(CUENTAS, { metodo: "PUT", datos: { id: c.id, is_active: !c.is_active } });
      avisar(c.is_active ? `«${c.name}» ya no sale al registrar.` : `«${c.name}» vuelve a salir.`);
      await cargar();
    } catch (error) {
      avisar(mensajeDe(error), "mal");
    }
  };

  // Las que se usan al registrar un movimiento. El resto del plan de cuentas es del contador.
  const grupos: [string, (c: Cuenta) => boolean][] = [
    ["De dónde entra", (c) => c.type === "Ingreso"],
    ["En qué se va", (c) => c.type === "Egreso" || c.type === "Costo"],
  ];

  return (
    <section className={cn(TARJETA, "space-y-5")}>
      <div>
        <h3 className="font-semibold text-foreground">Categorías de ingresos y egresos</h3>
        <p className="mt-1 text-sm text-muted-foreground">Llevan los códigos del plan de cuentas (PUC) para que tu contador las reconozca.</p>
      </div>
      {!cuentas ? (
        !fallo && <Cargando />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {grupos.map(([titulo, es]) => (
            <div key={titulo}>
              <h4 className="mb-1 text-sm font-semibold text-foreground">{titulo}</h4>
              <ul className="divide-y divide-border border-y border-border">
                {cuentas.filter((c) => es(c) && c.code.length > 1).map((c) => (
                  <li key={c.id} className={cn("flex min-h-11 items-center gap-3 text-sm", !c.is_active && "text-muted-foreground")}>
                    <span className="w-12 shrink-0 tabular-nums text-muted-foreground">{c.code}</span>
                    <span className="min-w-0 flex-1">{c.name}{!c.is_active && " (oculta)"}</span>
                    <BotonIcono titulo={`Cambiar el nombre de ${c.name}`} onClick={() => void renombrar(c)}><Pencil size={15} /></BotonIcono>
                    <BotonIcono titulo={c.is_active ? `Ocultar ${c.name}` : `Mostrar ${c.name}`} onClick={() => void alternar(c)}>{c.is_active ? <EyeOff size={15} /> : <Eye size={15} />}</BotonIcono>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
      {fallo && <Fallo texto={fallo} />}
      <form onSubmit={crear} className="grid grid-cols-2 items-end gap-3 sm:grid-cols-[7rem_1fr_9rem_auto]">
        <Campo rotulo="Código"><input inputMode="numeric" required pattern="\d{2,10}" title="Solo números, por ejemplo 5195" value={nueva.code} onChange={(e) => setNueva({ ...nueva, code: e.target.value })} className={CAMPO} /></Campo>
        <Campo rotulo="Clase">
          <select value={nueva.type} onChange={(e) => setNueva({ ...nueva, type: e.target.value })} className={CAMPO}>
            <option value="Egreso">Gasto</option>
            <option value="Costo">Costo</option>
            <option value="Ingreso">Ingreso</option>
          </select>
        </Campo>
        <Campo rotulo="Nombre" className="col-span-2 sm:col-span-1 sm:col-start-2 sm:row-start-1"><input required value={nueva.name} onChange={(e) => setNueva({ ...nueva, name: e.target.value })} className={CAMPO} /></Campo>
        <button type="submit" disabled={guardando} className="col-span-2 flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border px-4 text-sm font-semibold text-foreground transition-colors hover:bg-secondary/5 disabled:opacity-60 sm:col-span-1">
          {guardando ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />} Agregar
        </button>
      </form>
    </section>
  );
}

export default function ConfiguracionContable() {
  const [empresa, setEmpresa] = React.useState<Empresa | null>(null);
  const [fallo, setFallo] = React.useState("");
  const cargar = React.useCallback(() => {
    setFallo("");
    pedir<Empresa>("/api/accounting/settings").then(setEmpresa, (e) => setFallo(mensajeDe(e)));
  }, []);
  React.useEffect(cargar, [cargar]);

  return (
    <div className="space-y-6">
      <div className="pnl-encabezado">
        <h2 className="text-2xl font-bold text-secondary">Configuración</h2>
        <p className="mt-1 text-sm text-muted-foreground">Los datos de tus documentos y las categorías con las que se ordena la plata.</p>
      </div>
      {fallo && <Fallo texto={fallo} reintentar={cargar} />}
      {empresa ? <DatosEmpresa empresa={empresa} /> : !fallo && <Cargando />}
      <Categorias />
    </div>
  );
}
