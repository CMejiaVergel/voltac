"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { Eye, EyeOff, Loader2, Pencil, Plus } from "lucide-react";
import { avisar, mensajeDe, preguntar } from "../../../dialogos";
import { cn } from "../../../utils";
import type { AjustesEmpresa, Empresa } from "../../empresa";
import { CONCEPTOS, RESPONSABILIDADES, UVT, responsabilidades, type TablaFiscal } from "../../impuestos";
import { subirRut } from "../clientes-proveedores/components/rut";
import { SoltarArchivo } from "../SoltarArchivo";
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
    setValue,
    watch,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<AjustesEmpresa>({ defaultValues: empresa });

  const [leyendo, setLeyendo] = React.useState(false);
  const marcadas = responsabilidades(watch("responsabilidades"));
  const traer = async (f: File) => {
    setLeyendo(true);
    try {
      const r = await subirRut(f);
      if (r.document_number !== empresa.nit.replace(/\D/g, "").slice(0, r.document_number.length)) throw new Error(`Ese RUT es de ${r.name}, no de ${empresa.razon}.`);
      for (const [k, v] of Object.entries({ persona: r.persona, responsabilidades: r.responsabilidades, ciiu: r.ciiu, ciudad: r.ciudad, municipio: r.municipio, ...(empresa.direccion ? {} : { direccion: r.address }) })) if (v) setValue(k as keyof AjustesEmpresa, v, { shouldDirty: true });
      avisar("RUT leído. Revisa y guarda.");
    } catch (e) {
      avisar(mensajeDe(e), "mal");
    } finally {
      setLeyendo(false);
    }
  };
  const texto = (campo: keyof AjustesEmpresa, rotulo: string, pista = "", tipo = "text") => <Campo rotulo={rotulo}><input type={tipo} placeholder={pista} {...register(campo)} className={CAMPO} /></Campo>;

  const guardar = handleSubmit(async ({ tabla_fiscal: _t, tablero: _b, ...d }) => {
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
      <section className="space-y-4 border-t border-border pt-5">
        <div>
          <h3 className="font-semibold text-foreground">Ante la DIAN</h3>
          <p className="mt-1 text-sm text-muted-foreground">Con esto se sabe si cobras IVA y qué te pueden retener.</p>
        </div>
        <SoltarArchivo titulo="Suelta aquí el RUT de la empresa" pista="Llena estos datos solo. No se guarda el archivo." acepta="application/pdf,.pdf" ocupado={leyendo} alElegir={(f) => void traer(f)} />
        <p className="text-sm">{marcadas.length ? marcadas.map((c) => `${c} ${RESPONSABILIDADES[c] ?? ""}`.trim()).join(" · ") : "Todavía no has subido el RUT."}</p>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {texto("responsabilidades", "Responsabilidades", "05,07,48")}
          {texto("ciiu", "Actividad (CIIU)", "6201")}
          {texto("ciudad", "Ciudad")}
          {texto("municipio", "Código del municipio")}
        </div>
      </section>
      <section className="space-y-4 border-t border-border pt-5">
        <div>
          <h3 className="font-semibold text-foreground">Numeración autorizada</h3>
          <p className="mt-1 text-sm text-muted-foreground">La resolución que da la DIAN en MUISCA, en «Numeración de facturación». Hace falta para la factura electrónica.</p>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {texto("resolucion", "Número de resolución")}
          {texto("resolucion_prefijo", "Prefijo", "FE")}
          <div className="grid grid-cols-2 gap-2">{texto("resolucion_desde", "Desde", "1")}{texto("resolucion_hasta", "Hasta", "1000")}</div>
          {texto("resolucion_inicio", "Vigente desde", "", "date")}
          {texto("resolucion_vence", "Vence", "", "date")}
        </div>
      </section>
      <section className="space-y-4 border-t border-border pt-5">
        <div>
          <h3 className="font-semibold text-foreground">Firmas y cuenta para pagos</h3>
          <p className="mt-1 text-sm text-muted-foreground">Las firmas salen al pie de los estados financieros; la cuenta, en las propuestas.</p>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {texto("representante", "Representante legal")}
          {texto("representante_documento", "Su cédula")}
          {texto("contador", "Contador")}
          {texto("contador_tarjeta", "Su tarjeta profesional")}
          <Campo rotulo="A dónde te consignan" className="sm:col-span-2"><input {...register("cuenta_pago")} placeholder="Banco, tipo de cuenta y número" className={CAMPO} /></Campo>
        </div>
      </section>
      {errors.root && <Fallo texto={errors.root.message!} />}
      <div className="flex justify-end">
        <button type="submit" disabled={isSubmitting || !isDirty} className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-sm font-semibold text-white transition-colors hover:bg-primary/90 disabled:opacity-60">
          {isSubmitting && <Loader2 size={16} className="animate-spin" />} Guardar
        </button>
      </div>
    </form>
  );
}

/** La UVT y las tarifas cambian cada año o por decreto: se corrigen aquí, sin tocar el programa. */
function TablaDian({ empresa }: { empresa: Empresa }) {
  const guardada = React.useMemo<TablaFiscal>(() => { try { return JSON.parse(empresa.tabla_fiscal || "{}"); } catch { return {}; } }, [empresa]);
  const [t, setT] = React.useState(guardada);
  const [guardando, setGuardando] = React.useState(false);
  const ahora = new Date().getFullYear();
  const anos = [...new Set([...Object.keys({ ...UVT, ...t.uvt }), String(ahora + 1)])].sort();
  const tarifa = (id: string, k: "tarifa" | "noDeclara" | "base", v: string) => setT((x) => ({ ...x, conceptos: { ...x.conceptos, [id]: { ...x.conceptos?.[id], [k]: Number(v) || 0 } } }));
  const guardar = async (nueva: TablaFiscal) => {
    setGuardando(true);
    try {
      await pedir("/api/accounting/settings", { metodo: "PUT", datos: { tabla_fiscal: JSON.stringify(nueva) } });
      setT(nueva);
      avisar("Valores guardados.");
    } catch (e) {
      avisar(mensajeDe(e), "mal");
    } finally {
      setGuardando(false);
    }
  };
  const NUMERO = "w-20 rounded border border-border bg-background px-2 py-1 text-right text-sm";
  return (
    <section className={cn(TARJETA, "space-y-4")}>
      <div>
        <h3 className="font-semibold text-foreground">UVT y retenciones</h3>
        <p className="mt-1 text-sm text-muted-foreground">Vienen con la tabla vigente al 30 de diciembre de 2026 (Decreto 572 de 2025, que está demandado y puede cambiar). Pídele a tu contador que la confirme.</p>
      </div>
      <div className="flex flex-wrap gap-4">
        {anos.map((a) => <Campo key={a} rotulo={`UVT ${a}`}><input type="number" inputMode="numeric" value={t.uvt?.[a] ?? UVT[a] ?? ""} placeholder="Sin publicar" onChange={(e) => setT((x) => { const uvt = { ...x.uvt }; if (Number(e.target.value) > 0) uvt[a] = Number(e.target.value); else delete uvt[a]; return { ...x, uvt }; })} onWheel={(e) => e.currentTarget.blur()} className={cn(CAMPO, "max-w-32")} /></Campo>)}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[34rem] text-sm">
          <thead className="border-b border-border text-xs text-muted-foreground"><tr><th className="py-2 text-left">Concepto</th><th className="px-2 py-2 text-right">Declara renta, %</th><th className="px-2 py-2 text-right">No declara, %</th><th className="py-2 text-right">Desde, en UVT</th></tr></thead>
          <tbody>
            {CONCEPTOS.filter((c) => c.id !== "ninguna").map((c) => (
              <tr key={c.id} className="border-b border-border last:border-0">
                <td className="py-1.5">{c.nombre}</td>
                {(["tarifa", "noDeclara", "base"] as const).map((k) => <td key={k} className="px-2 py-1.5 text-right last:pr-0"><input type="number" min="0" step="any" aria-label={`${c.nombre}, ${k === "base" ? "base en UVT" : k === "tarifa" ? "declara" : "no declara"}`} value={t.conceptos?.[c.id]?.[k] ?? c[k]} onChange={(e) => tarifa(c.id, k, e.target.value)} onWheel={(e) => e.currentTarget.blur()} className={NUMERO} /></td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap justify-end gap-3">
        <button type="button" disabled={guardando} onClick={() => void guardar({})} className="min-h-11 rounded-lg border border-border px-4 text-sm font-medium hover:bg-secondary/5 disabled:opacity-60">Volver a los de fábrica</button>
        <button type="button" disabled={guardando} onClick={() => void guardar(t)} className="flex min-h-11 items-center gap-2 rounded-lg bg-primary px-6 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-60">{guardando && <Loader2 size={16} className="animate-spin" />} Guardar</button>
      </div>
    </section>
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
    ["Lo que tiene y lo que debe", (c) => ["Activo", "Pasivo", "Patrimonio"].includes(c.type)],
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
        <p className="mt-1 text-sm text-muted-foreground">Los datos de tus documentos, los valores de la DIAN y las categorías con las que se ordena la plata.</p>
      </div>
      {fallo && <Fallo texto={fallo} reintentar={cargar} />}
      {empresa ? <><DatosEmpresa empresa={empresa} /><TablaDian empresa={empresa} /></> : !fallo && <Cargando />}
      <Categorias />
    </div>
  );
}
