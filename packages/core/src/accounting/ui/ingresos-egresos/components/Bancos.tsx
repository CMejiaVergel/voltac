"use client";

import * as React from "react";
import { Banknote, CreditCard, FileUp, Landmark, Pencil, Plus } from "lucide-react";
import { avisar, mensajeDe } from "../../../../dialogos";
import { cn } from "../../../../utils";
import { pedir } from "../../../../pedir";
import { BotonIcono, CAMPO, Campo, PieFormulario, Ventana } from "../../../../piezas";
import { dinero } from "../../../comun";

export interface Banco {
  id: number;
  nombre: string;
  clase: string;
  numero: string | null;
  activa: number;
  saldo: number;
}
const CLASES: Record<string, string> = { ahorros: "Cuenta de ahorros", corriente: "Cuenta corriente", caja: "Efectivo", tarjeta: "Tarjeta de crédito" };

/** Las cuentas con su saldo. Tocar una deja solo sus movimientos. */
export function Bancos({ bancos, elegido, alElegir, alCambiar, alSubir }: { bancos: Banco[]; elegido: number; alElegir: (id: number) => void; alCambiar: () => void; alSubir: (b: Banco) => void }) {
  const [editando, setEditando] = React.useState<Partial<Banco> | null>(null);
  return (
    <section>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {bancos.filter((b) => b.activa || b.saldo).map((b) => {
          const Icono = b.clase === "caja" ? Banknote : b.clase === "tarjeta" ? CreditCard : Landmark;
          return (
            <div key={b.id} className={cn("rounded-xl border bg-background p-4 shadow-sm", elegido === b.id ? "border-primary ring-1 ring-primary" : "border-border")}>
              <div className="flex items-start gap-2">
                <button type="button" aria-pressed={elegido === b.id} onClick={() => alElegir(elegido === b.id ? 0 : b.id)} className="min-w-0 flex-1 text-left">
                  <span className="flex items-center gap-2 text-sm font-medium text-foreground"><Icono size={16} className="shrink-0 text-muted-foreground" /> <span className="min-w-0 break-words">{b.nombre}</span></span>
                  <span className={cn("mt-1 block text-xl font-bold tabular-nums", b.saldo < 0 ? "text-red-600" : "text-foreground")}>{dinero(b.saldo)}</span>
                  <span className="text-xs text-muted-foreground">{CLASES[b.clase]}{b.numero && ` · ${b.numero}`}{!b.activa && " · cerrada"}</span>
                </button>
                <BotonIcono titulo={`Editar ${b.nombre}`} onClick={() => setEditando(b)}><Pencil size={14} /></BotonIcono>
              </div>
              {b.clase !== "caja" && (
                <button type="button" onClick={() => alSubir(b)} className="mt-2 flex min-h-9 items-center gap-1.5 text-sm font-medium text-primary hover:underline"><FileUp size={15} /> Subir extracto</button>
              )}
            </div>
          );
        })}
        <button type="button" onClick={() => setEditando({ clase: "ahorros", activa: 1 })} className="flex min-h-24 items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary/5">
          <Plus size={16} /> Agregar cuenta
        </button>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">El saldo sale de lo que está anotado aquí. Si no coincide con el banco, falta subir el extracto o escribir los saldos iniciales en Contador.</p>
      {editando && <EditarBanco banco={editando} alCerrar={() => setEditando(null)} alGuardar={alCambiar} />}
    </section>
  );
}

function EditarBanco({ banco, alCerrar, alGuardar }: { banco: Partial<Banco>; alCerrar: () => void; alGuardar: () => void }) {
  const [d, setD] = React.useState({ nombre: banco.nombre ?? "", clase: banco.clase ?? "ahorros", numero: banco.numero ?? "", activa: !!banco.activa });
  const [error, setError] = React.useState("");
  const [guardando, setGuardando] = React.useState(false);
  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    try {
      await pedir("/api/accounting/bancos", { metodo: banco.id ? "PUT" : "POST", datos: { ...d, id: banco.id } });
      avisar("Cuenta guardada.");
      alGuardar();
      alCerrar();
    } catch (e) {
      setError(mensajeDe(e));
      setGuardando(false);
    }
  };
  return (
    <Ventana titulo={banco.id ? "Editar cuenta" : "Nueva cuenta"} ancho="max-w-md" alCerrar={alCerrar}>
      <form onSubmit={guardar}>
        <div className="pnl-hoja-cuerpo space-y-4 p-6">
          <Campo rotulo="Nombre"><input required value={d.nombre} onChange={(e) => setD({ ...d, nombre: e.target.value })} placeholder="Bancolombia de la empresa" className={CAMPO} /></Campo>
          <Campo rotulo="Clase"><select value={d.clase} onChange={(e) => setD({ ...d, clase: e.target.value })} className={CAMPO}>{Object.entries(CLASES).map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></Campo>
          <Campo rotulo="Últimos números"><input value={d.numero} onChange={(e) => setD({ ...d, numero: e.target.value })} placeholder="Para reconocerla" className={CAMPO} /></Campo>
          {banco.id && <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" checked={d.activa} onChange={(e) => setD({ ...d, activa: e.target.checked })} className="h-4 w-4" /> La sigo usando</label>}
        </div>
        <PieFormulario guardando={guardando} texto="Guardar" error={error} />
      </form>
    </Ventana>
  );
}
