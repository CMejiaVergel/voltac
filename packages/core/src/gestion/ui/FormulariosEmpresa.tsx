"use client";

import * as React from "react";
import { Trash2 } from "lucide-react";
import { avisar } from "@voltac/core/dialogos";
import { CAMPO, Campo, PieFormulario, Ventana } from "@voltac/core/piezas";
import { TONOS, type Empresa, type PersonaEmpresa } from "@voltac/core/gestion/comun";
import { borrarPersona, guardarEmpresa, guardarPersona } from "./acciones-clientes";

type Cambio = React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>;

export function FormularioEmpresa({ empresa: e, sugerida, alCerrar, alGuardar }: { empresa?: Empresa; sugerida?: { nombre?: string; dominios?: string }; alCerrar: () => void; alGuardar?: (id: number) => void }) {
  const [inicio] = React.useState(() => ({ nombre: e?.nombre ?? sugerida?.nombre ?? "", nit: e?.nit ?? "", sector: e?.sector ?? "", ciudad: e?.ciudad ?? "", web: e?.web ?? "", dominios: e?.dominios.join(", ") ?? sugerida?.dominios ?? "", tono: e?.tono ?? "", notas: e?.notas ?? "" }));
  const [f, setF] = React.useState(inicio);
  const [error, setError] = React.useState("");
  const [guardando, setGuardando] = React.useState(false);
  const pon = (c: keyof typeof f) => (ev: Cambio) => setF({ ...f, [c]: ev.target.value });
  const guardar = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setGuardando(true);
    const r = await guardarEmpresa(e?.id ?? null, f).catch(() => ({ error: "No hay conexión. Intenta de nuevo.", id: undefined }));
    setGuardando(false);
    if (r.error) return setError(r.error);
    avisar(e ? "Guardado." : "Empresa creada.");
    alCerrar();
    alGuardar?.(r.id!);
  };
  return (
    <Ventana titulo={e ? "Editar empresa" : "Nueva empresa"} cambios={JSON.stringify(f) !== JSON.stringify(inicio)} ancho="max-w-xl" alCerrar={alCerrar}>
      <form onSubmit={(ev) => void guardar(ev)}>
        <div className="pnl-hoja-cuerpo grid grid-cols-2 gap-4 p-6">
          <Campo rotulo="Nombre" className="col-span-2"><input value={f.nombre} onChange={pon("nombre")} className={CAMPO} /></Campo>
          <Campo rotulo="Sector"><input value={f.sector} onChange={pon("sector")} placeholder="Metalmecánica" className={CAMPO} /></Campo>
          <Campo rotulo="Ciudad"><input value={f.ciudad} onChange={pon("ciudad")} className={CAMPO} /></Campo>
          <Campo rotulo="NIT"><input value={f.nit} onChange={pon("nit")} className={CAMPO} /></Campo>
          <Campo rotulo="Página web"><input value={f.web} onChange={pon("web")} className={CAMPO} /></Campo>
          <Campo rotulo="Desde qué dominios escriben" className="col-span-2">
            <input value={f.dominios} onChange={pon("dominios")} placeholder="empresa.com" className={CAMPO} />
            <span className="mt-1 block text-sm text-muted-foreground">Sus correos se guardan solos en la carpeta de la empresa.</span>
          </Campo>
          <div className="col-span-2">
            <span className="mb-2 block text-sm font-medium">Color de su carpeta</span>
            <div className="ges-tonos">
              {Object.entries(TONOS).map(([id, t]) => <button key={id} type="button" aria-label={t.nombre} title={t.nombre} aria-pressed={f.tono === id} style={{ background: t.fondo }} onClick={() => setF({ ...f, tono: id })} />)}
            </div>
          </div>
          <Campo rotulo="Notas" className="col-span-2"><textarea rows={3} value={f.notas} onChange={pon("notas")} className={CAMPO} /></Campo>
        </div>
        <PieFormulario guardando={guardando} texto="Guardar" error={error} />
      </form>
    </Ventana>
  );
}

export function FormularioPersona({ empresa, persona: p, sugerida, alCerrar }: { empresa: number; persona?: PersonaEmpresa; sugerida?: { nombre: string; correo: string }; alCerrar: () => void }) {
  const [inicio] = React.useState(() => ({ nombre: p?.nombre ?? sugerida?.nombre ?? "", cargo: p?.cargo ?? "", correo: p?.correo ?? sugerida?.correo ?? "", telefono: p?.telefono ?? "" }));
  const [f, setF] = React.useState(inicio);
  const [error, setError] = React.useState("");
  const [guardando, setGuardando] = React.useState(false);
  const pon = (c: keyof typeof f) => (ev: Cambio) => setF({ ...f, [c]: ev.target.value });
  const terminar = async (trabajo: Promise<{ error?: string }>, dicho: string) => {
    setGuardando(true);
    const r = await trabajo.catch(() => ({ error: "No hay conexión. Intenta de nuevo." }));
    setGuardando(false);
    if (r.error) return setError(r.error);
    avisar(dicho);
    alCerrar();
  };
  return (
    <Ventana titulo={p ? "Editar persona" : "Agregar persona"} cambios={JSON.stringify(f) !== JSON.stringify(inicio)} ancho="max-w-md" alCerrar={alCerrar}>
      <form onSubmit={(ev) => { ev.preventDefault(); void terminar(guardarPersona(empresa, { ...f, id: p?.id }), "Guardado."); }}>
        <div className="pnl-hoja-cuerpo grid gap-4 p-6">
          <Campo rotulo="Nombre"><input value={f.nombre} onChange={pon("nombre")} className={CAMPO} /></Campo>
          <Campo rotulo="Cargo"><input value={f.cargo} onChange={pon("cargo")} className={CAMPO} /></Campo>
          <Campo rotulo="Correo"><input type="email" value={f.correo} onChange={pon("correo")} className={CAMPO} /></Campo>
          <Campo rotulo="Teléfono"><input type="tel" value={f.telefono} onChange={pon("telefono")} className={CAMPO} /></Campo>
        </div>
        <PieFormulario
          guardando={guardando}
          texto="Guardar"
          error={error}
          extra={p && <button type="button" onClick={() => void terminar(borrarPersona(p.id), "Ya no está en la ficha.")} className="flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-destructive"><Trash2 size={16} /> Quitar</button>}
        />
      </form>
    </Ventana>
  );
}
