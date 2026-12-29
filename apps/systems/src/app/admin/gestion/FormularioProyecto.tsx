"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { avisar } from "@voltac/core/dialogos";
import { hoy } from "@voltac/core/fechas";
import { CAMPO, Campo, PieFormulario, Ventana } from "@voltac/core/piezas";
import { ESTADOS_PROYECTO, TIPO, TIPOS, type EstadoProyecto, type Proyecto, type TipoProyecto } from "@/lib/gestion/comun";
import { crearProyecto, guardarProyecto } from "./actions";
import "@/components/panel/gestion.css";

export const PRODUCTOS = ["Quantycs Tools", "Quantycs Maintenance", "Quantycs Digital Twins", "Quantycs Projects", "Software a la medida"];

export function FormularioProyecto({ proyecto: p, empresas, empresa, alCerrar }: { proyecto?: Proyecto; empresas: { id: number; nombre: string }[]; empresa?: number; alCerrar: () => void }) {
  const router = useRouter();
  const [inicio] = React.useState(() => ({ nombre: p?.nombre ?? "", tipo: (p?.tipo ?? "piloto") as TipoProyecto, empresa_id: String(p?.empresa_id ?? empresa ?? ""), producto: p?.producto ?? "", estado: (p?.estado ?? "planeado") as EstadoProyecto, inicia: p?.inicia ?? hoy(), termina: p?.termina ?? "", objetivo: p?.objetivo ?? "", responsable: p?.responsable ?? "" }));
  const [f, setF] = React.useState(inicio);
  const [plantilla, setPlantilla] = React.useState(true);
  const [error, setError] = React.useState("");
  const [guardando, setGuardando] = React.useState(false);
  const lista = React.useId();
  const pon = (c: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [c]: e.target.value });
  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    const datos = { ...f, empresa_id: Number(f.empresa_id) || null };
    const r = await (p ? guardarProyecto(p.id, datos) : crearProyecto(datos, plantilla)).catch(() => ({ error: "No hay conexión. Intenta de nuevo.", id: undefined }));
    setGuardando(false);
    if (r.error) return setError(r.error);
    avisar(p ? "Guardado." : "Proyecto creado.");
    alCerrar();
    if (!p) router.push(`/admin/gestion/${r.id}`);
  };
  return (
    <Ventana titulo={p ? "Editar proyecto" : "Nuevo proyecto"} cambios={JSON.stringify(f) !== JSON.stringify(inicio)} ancho="max-w-2xl" alCerrar={alCerrar}>
      <form onSubmit={(e) => void guardar(e)}>
        <div className="pnl-hoja-cuerpo grid grid-cols-2 gap-4 p-6">
          <div className="ges-clases col-span-2" role="group" aria-label="Qué clase de proyecto es">
            {TIPOS.map((t) => (
              <button key={t} type="button" aria-pressed={f.tipo === t} onClick={() => setF({ ...f, tipo: t })} style={f.tipo === t ? { background: TIPO[t].fondo, color: TIPO[t].tinta } : undefined}>
                <b>{TIPO[t].nombre}</b>
                <span>{TIPO[t].que}</span>
              </button>
            ))}
          </div>
          <Campo rotulo="Nombre" className="col-span-2"><input value={f.nombre} onChange={pon("nombre")} placeholder="Piloto de Quantycs Tools" className={CAMPO} /></Campo>
          <Campo rotulo="Empresa"><select value={f.empresa_id} onChange={pon("empresa_id")} className={CAMPO}><option value="">Interno, sin empresa</option>{empresas.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}</select></Campo>
          <Campo rotulo="Producto"><input list={lista} value={f.producto} onChange={pon("producto")} className={CAMPO} /></Campo>
          <datalist id={lista}>{PRODUCTOS.map((x) => <option key={x} value={x} />)}</datalist>
          <Campo rotulo="Empieza"><input type="date" value={f.inicia} onChange={pon("inicia")} className={CAMPO} /></Campo>
          <Campo rotulo={p || !plantilla ? "Termina" : "Termina (vacío: según el cronograma)"}><input type="date" value={f.termina} onChange={pon("termina")} className={CAMPO} /></Campo>
          {p && <Campo rotulo="Estado"><select value={f.estado} onChange={pon("estado")} className={CAMPO}>{Object.entries(ESTADOS_PROYECTO).map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></Campo>}
          <Campo rotulo="Responsable"><input value={f.responsable} onChange={pon("responsable")} className={CAMPO} /></Campo>
          <Campo rotulo="Para qué se hace" className="col-span-2"><textarea rows={3} value={f.objetivo} onChange={pon("objetivo")} placeholder="Qué tiene que pasar para decir que salió bien" className={CAMPO} /></Campo>
          {!p && <label className="col-span-2 flex min-h-11 items-center gap-2.5 text-sm font-medium"><input type="checkbox" checked={plantilla} onChange={(e) => setPlantilla(e.target.checked)} className="h-4 w-4" /> Empezar con el cronograma sugerido de {TIPO[f.tipo].nombre.toLowerCase()}</label>}
        </div>
        <PieFormulario guardando={guardando} texto={p ? "Guardar" : "Crear proyecto"} error={error} />
      </form>
    </Ventana>
  );
}
