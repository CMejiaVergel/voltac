"use client";

import * as React from "react";
import { Bell, Calculator, Video } from "lucide-react";
import { avisar } from "@voltac/core/dialogos";
import { diasHasta } from "@voltac/core/fechas";
import { CAMPO, Campo, PieFormulario, Ventana } from "@voltac/core/piezas";
import { TIPOS_RECORDATORIO, type Cita } from "@voltac/core/calendario/comun";
import { cn } from "@voltac/core/utils";
import { agendarReunion, guardarRecordatorio } from "./acciones";

const DURA = [15, 30, 45, 60, 90, 120, 180, 240];
const enPalabras = (m: number) => (m < 60 ? `${m} min` : `${(m / 60).toLocaleString("es-CO")} ${m === 60 ? "hora" : "horas"}`);

/** Anotar algo: un recordatorio, una reunión a la que entra el asistente, o un evento contable. */
export function Nuevo({ dia, hora = "", cita, reuniones, contabilidad, alContable, alCerrar, alGuardar }: { dia: string; hora?: string; cita?: Cita; reuniones: boolean; contabilidad: boolean; alContable: () => void; alCerrar: () => void; alGuardar: () => void }) {
  const [clase, setClase] = React.useState<"recordatorio" | "reunion">("recordatorio");
  const [inicio] = React.useState(() => ({
    titulo: cita?.titulo ?? "",
    tipo: Object.entries(TIPOS_RECORDATORIO).find(([, n]) => n === cita?.que || (cita?.que === "Reunión" && n === "Cita"))?.[0] ?? "recordatorio",
    dia,
    hora: cita ? (cita.hora ?? "") : hora,
    minutos: cita?.minutos && cita.minutos < 1440 ? cita.minutos : 30,
    dias: cita ? diasHasta(cita.hasta) - diasHasta(cita.dia) + 1 : 7,
    notas: cita?.detalle ?? "",
    enlace: "",
  }));
  const [f, setF] = React.useState(inicio);
  const [error, setError] = React.useState("");
  const [guardando, setGuardando] = React.useState(false);
  const pon = (campo: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [campo]: e.target.value });
  const campana = clase === "recordatorio" && f.tipo === "campana";

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    setError("");
    const r = await (clase === "reunion"
      ? agendarReunion({ titulo: f.titulo, enlace: f.enlace, dia: f.dia, hora: f.hora, minutos: Number(f.minutos), contexto: f.notas })
      : guardarRecordatorio(cita ? Number(cita.clave.split(":")[1]) : null, { ...f, minutos: Number(f.minutos), dias: Number(f.dias) })
    ).catch(() => ({ error: "No hay conexión. Intenta de nuevo." }));
    setGuardando(false);
    if (r.error) return setError(r.error);
    avisar(cita ? "Guardado." : clase === "reunion" ? "Reunión agendada." : "Anotado.");
    alGuardar();
    alCerrar();
  };

  return (
    <Ventana titulo={cita ? "Editar" : "Anotar en el calendario"} cambios={JSON.stringify(f) !== JSON.stringify(inicio)} ancho="max-w-lg" alCerrar={alCerrar}>
      <form onSubmit={(e) => void guardar(e)}>
        <div className="pnl-hoja-cuerpo grid grid-cols-2 gap-4 p-6">
          {!cita && (reuniones || contabilidad) && (
            <div className="cal-clases col-span-2" role="group" aria-label="Qué vas a anotar">
              <button type="button" aria-pressed={clase === "recordatorio"} onClick={() => setClase("recordatorio")}><Bell size={18} /> Recordatorio</button>
              {reuniones && <button type="button" aria-pressed={clase === "reunion"} onClick={() => setClase("reunion")}><Video size={18} /> Reunión</button>}
              {contabilidad && <button type="button" onClick={alContable}><Calculator size={18} /> Contable</button>}
            </div>
          )}
          <Campo rotulo="Título" className="col-span-2"><input value={f.titulo} onChange={pon("titulo")} placeholder={clase === "reunion" ? "Revisión del piloto" : "Llamar para confirmar la visita"} className={CAMPO} /></Campo>
          {clase === "reunion" && <Campo rotulo="Enlace de Meet, Teams o Zoom" className="col-span-2"><input type="url" value={f.enlace} onChange={pon("enlace")} placeholder="https://meet.google.com/…" className={CAMPO} /></Campo>}
          {clase === "recordatorio" && <Campo rotulo="Qué es" className="col-span-2"><select value={f.tipo} onChange={pon("tipo")} className={CAMPO}>{Object.entries(TIPOS_RECORDATORIO).map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></Campo>}
          <Campo rotulo={campana ? "Empieza" : "Fecha"}><input type="date" required value={f.dia} onChange={pon("dia")} className={CAMPO} /></Campo>
          {campana ? (
            <Campo rotulo="Cuántos días dura"><input type="number" min={1} max={92} value={f.dias} onChange={pon("dias")} className={CAMPO} /></Campo>
          ) : (
            <Campo rotulo={clase === "reunion" ? "Hora" : "Hora (vacía: todo el día)"}><input type="time" required={clase === "reunion"} value={f.hora} onChange={pon("hora")} className={CAMPO} /></Campo>
          )}
          {!campana && f.hora && (
            <Campo rotulo="Cuánto dura" className="col-span-2">
              <select value={f.minutos} onChange={pon("minutos")} className={CAMPO}>{[...new Set([...DURA, Number(f.minutos)])].sort((a, b) => a - b).map((m) => <option key={m} value={m}>{enPalabras(m)}</option>)}</select>
            </Campo>
          )}
          <Campo rotulo={clase === "reunion" ? "Qué debe saber el asistente antes de entrar" : "Notas"} className={cn("col-span-2")}><textarea rows={3} value={f.notas} onChange={pon("notas")} className={CAMPO} /></Campo>
        </div>
        <PieFormulario guardando={guardando} texto="Guardar" error={error} />
      </form>
    </Ventana>
  );
}
