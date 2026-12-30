"use client";

import * as React from "react";
import { Loader2, UserPlus } from "lucide-react";
import { SoltarArchivo } from "../SoltarArchivo";
import { deRut, subirRut } from "../clientes-proveedores/components/rut";
import { avisar, mensajeDe } from "../../../dialogos";
import { pedir } from "../../../pedir";
import { CAMPO, Fallo } from "../../../piezas";

const NUEVO: Record<string, string> = { name: "", document_type: "NIT", document_number: "", email: "", phone: "" };

interface Persona {
  id: number;
  name: string;
  is_active: number;
}

/**
 * Elegir el cliente o el proveedor, o crearlo ahí mismo sin perder lo que ya se escribió.
 *
 * Si el elegido se borró después, se sigue mostrando: un documento viejo no puede quedar sin
 * nombre porque ya no se trabaje con esa empresa.
 */
export function Tercero({
  emitida,
  fijo,
  valor,
  nombre,
  sugerido,
  alElegir,
  error,
}: {
  emitida: boolean;
  /** El documento ya no deja cambiarlo. */
  fijo?: boolean;
  valor: string;
  /** El nombre que ya venía con el documento. */
  nombre?: string | null;
  /** Lo que traía una factura en PDF de alguien que todavía no está en la lista. */
  sugerido?: { name: string; document_number: string } | null;
  alElegir: (id: string) => void;
  error?: string;
}) {
  const rotulo = emitida ? "Cliente" : "Proveedor";
  const ruta = `/api/accounting/${emitida ? "clients" : "suppliers"}`;
  const id = React.useId();
  const [lista, setLista] = React.useState<Persona[] | null>(null);
  const [fallo, setFallo] = React.useState("");
  const [creando, setCreando] = React.useState(!!sugerido);
  const [guardando, setGuardando] = React.useState(false);
  const [nuevo, setNuevo] = React.useState<Record<string, string>>({ ...NUEVO, ...sugerido });

  const cargar = React.useCallback(() => {
    setFallo("");
    pedir<Persona[]>(ruta).then(setLista, (e) => setFallo(mensajeDe(e)));
  }, [ruta]);
  React.useEffect(cargar, [cargar]);

  const [leyendo, setLeyendo] = React.useState(false);
  const traerRut = async (archivo: File) => {
    setLeyendo(true);
    setFallo("");
    try {
      const r = await subirRut(archivo);
      const suyo = emitida ? r.cliente : r.proveedor;
      if (suyo) {
        alElegir(String(suyo.id));
        avisar(`${suyo.name} ya estaba en tu lista: quedó elegido.`);
        setCreando(false);
      } else setNuevo({ ...NUEVO, ...deRut(r) });
    } catch (e) {
      setFallo(mensajeDe(e));
    } finally {
      setLeyendo(false);
    }
  };

  const crear = async () => {
    if (!nuevo.name.trim() || guardando) return;
    setGuardando(true);
    setFallo("");
    try {
      const creado = await pedir<Persona>(ruta, { metodo: "POST", datos: nuevo });
      setLista((l) => [...(l ?? []), { ...creado, is_active: 1 }].sort((a, b) => a.name.localeCompare(b.name, "es")));
      alElegir(String(creado.id));
      avisar(`${rotulo} creado.`);
      setCreando(false);
      setNuevo(NUEVO);
    } catch (e) {
      setFallo(mensajeDe(e));
    } finally {
      setGuardando(false);
    }
  };

  const activos = (lista ?? []).filter((p) => p.is_active);
  const falta = valor && !activos.some((p) => String(p.id) === valor);

  return (
    <div className="md:col-span-2">
      <div className="mb-1 flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium">{rotulo} *</label>
        {!fijo && (
          <button type="button" aria-expanded={creando} onClick={() => setCreando((v) => !v)} className="flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
            <UserPlus size={15} /> Crear {rotulo.toLowerCase()}
          </button>
        )}
      </div>
      <select id={id} value={valor} aria-invalid={!!error} onChange={(e) => alElegir(e.target.value)} className={CAMPO}>
        <option value="">{lista ? "Seleccionar…" : "Cargando…"}</option>
        {falta && <option value={valor}>{nombre || lista?.find((p) => String(p.id) === valor)?.name || "Cargando…"}</option>}
        {activos.map((p) => (
          <option key={p.id} value={String(p.id)}>{p.name}</option>
        ))}
      </select>
      {error && <p className="mt-1 text-xs font-medium text-red-700">{error}</p>}
      {fallo && !creando && <div className="mt-2"><Fallo texto={fallo} reintentar={cargar} /></div>}

      {creando && (
        <div
          className="mt-3 space-y-3 rounded-xl border border-border bg-secondary/5 p-4"
          onKeyDown={(e) => {
            // Está dentro del formulario del documento: Enter crea al tercero y no lo guarda todo.
            if (e.key !== "Enter" || (e.target as Element).tagName === "BUTTON") return;
            e.preventDefault();
            void crear();
          }}
        >
          {sugerido && <p className="text-sm text-muted-foreground">No está en tu lista. Revisa los datos y créalo.</p>}
          <SoltarArchivo titulo="Con el RUT se llena solo" pista="Suelta el PDF o tócalo para elegirlo" acepta="application/pdf,.pdf" ocupado={leyendo} alElegir={(f) => void traerRut(f)} className="bg-background" />
          <div className="grid grid-cols-2 gap-3">
            {(
              [
                ["name", "Nombre o razón social *", "text", "col-span-2"],
                ["document_number", "NIT o documento", "text", ""],
                ["phone", "Teléfono", "tel", ""],
                ["email", "Correo", "email", "col-span-2"],
              ] as const
            ).map(([campo, texto, tipo, clase]) => (
              <label key={campo} className={`block ${clase}`}>
                <span className="mb-1 block text-xs font-medium">{texto}</span>
                <input type={tipo} autoFocus={campo === "name"} value={nuevo[campo] ?? ""} onChange={(e) => setNuevo({ ...nuevo, [campo]: e.target.value })} className={CAMPO} />
              </label>
            ))}
          </div>
          {fallo && <Fallo texto={fallo} />}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreando(false)} className="rounded-lg border border-border px-4 py-2 text-sm text-foreground hover:bg-background">Cancelar</button>
            <button type="button" onClick={() => void crear()} disabled={guardando || !nuevo.name.trim()} className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-60">
              {guardando && <Loader2 size={15} className="animate-spin" />} Crear y elegir
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
