"use client";

import * as React from "react";
import { avisar } from "@voltac/core/dialogos";
import { verDia } from "@voltac/core/fechas";
import { CAMPO, Campo, PieFormulario, Ventana } from "@voltac/core/piezas";
import { CLASES_TICKET, PRIORIDADES, limiteDe, type Ticket } from "@voltac/core/gestion/comun";
import { crearTicket, ponerTicket } from "./acciones";

export function FormularioTicket({ ticket: t, nuevo, empresas, proyectos, alCerrar, alGuardar }: { ticket?: Ticket; nuevo?: Partial<Ticket>; empresas: { id: number; nombre: string }[]; proyectos: { id: number; nombre: string; empresa_id: number | null }[]; alCerrar: () => void; alGuardar?: (id: number) => void }) {
  const de = t ?? nuevo;
  const [inicio] = React.useState(() => ({ titulo: de?.titulo ?? "", detalle: de?.detalle ?? "", clase: String(de?.clase ?? "falla"), prioridad: de?.prioridad ?? "Media", empresa_id: String(de?.empresa_id ?? ""), gestion_id: String(de?.gestion_id ?? ""), reporta: de?.reporta ?? "", correo: de?.correo ?? "", limite: t?.limite ?? "" }));
  const [f, setF] = React.useState(inicio);
  const [error, setError] = React.useState("");
  const [guardando, setGuardando] = React.useState(false);
  const pon = (c: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [c]: e.target.value });
  const suyos = proyectos.filter((p) => !f.empresa_id || p.empresa_id === Number(f.empresa_id));
  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    const datos = { ...f, empresa_id: Number(f.empresa_id) || null, gestion_id: Number(f.gestion_id) || null, correo_ref: nuevo?.correo_ref ?? undefined };
    const r = await (t ? ponerTicket(t.id, datos) : crearTicket(datos)).catch(() => ({ error: "No hay conexión. Intenta de nuevo.", id: undefined }));
    setGuardando(false);
    if (r.error) return setError(r.error);
    avisar(t ? "Guardado." : `Ticket #${r.id} creado.`);
    alCerrar();
    alGuardar?.(t?.id ?? r.id!);
  };
  return (
    <Ventana titulo={t ? `Editar el ticket #${t.id}` : "Nuevo ticket"} cambios={JSON.stringify(f) !== JSON.stringify(inicio)} ancho="max-w-xl" alCerrar={alCerrar}>
      <form onSubmit={(e) => void guardar(e)}>
        <div className="pnl-hoja-cuerpo grid grid-cols-2 gap-4 p-6">
          <Campo rotulo="Qué pasa" className="col-span-2"><input value={f.titulo} onChange={pon("titulo")} placeholder="El informe de herramientas sale vacío" className={CAMPO} /></Campo>
          <Campo rotulo="Clase"><select value={f.clase} onChange={pon("clase")} className={CAMPO}>{Object.entries(CLASES_TICKET).map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></Campo>
          <Campo rotulo="Prioridad"><select value={f.prioridad} onChange={pon("prioridad")} className={CAMPO}>{PRIORIDADES.map((p) => <option key={p}>{p}</option>)}</select></Campo>
          <Campo rotulo="Empresa"><select value={f.empresa_id} onChange={(e) => setF({ ...f, empresa_id: e.target.value, gestion_id: "" })} className={CAMPO}><option value="">Sin empresa</option>{empresas.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}</select></Campo>
          <Campo rotulo="Proyecto"><select value={f.gestion_id} onChange={pon("gestion_id")} className={CAMPO}><option value="">Sin proyecto</option>{suyos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></Campo>
          <Campo rotulo="Quién lo reporta"><input value={f.reporta} onChange={pon("reporta")} className={CAMPO} /></Campo>
          <Campo rotulo="Su correo"><input type="email" value={f.correo} onChange={pon("correo")} className={CAMPO} /></Campo>
          <Campo rotulo="Resolver antes de" className="col-span-2">
            <input type="date" value={f.limite} onChange={pon("limite")} className={CAMPO} />
            {!f.limite && <span className="mt-1 block text-sm text-muted-foreground">Vacío: {verDia(limiteDe(f.prioridad), { weekday: "long", day: "numeric", month: "long" })}, por su prioridad.</span>}
          </Campo>
          <Campo rotulo="Detalle" className="col-span-2"><textarea rows={5} value={f.detalle} onChange={pon("detalle")} placeholder="Qué estaba haciendo, qué esperaba y qué salió" className={CAMPO} /></Campo>
        </div>
        <PieFormulario guardando={guardando} texto={t ? "Guardar" : "Crear ticket"} error={error} />
      </form>
    </Ventana>
  );
}
