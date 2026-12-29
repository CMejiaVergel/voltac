"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { avisar } from "@voltac/core/dialogos";
import { hoy } from "@voltac/core/fechas";
import { CAMPO, Campo, PieFormulario, Ventana } from "@voltac/core/piezas";
import { ESTADOS_PROYECTO, TIPO, tiposDe, type EstadoProyecto, type Proyecto, type TipoProyecto } from "@voltac/core/gestion/comun";
import { useMarca } from "@voltac/core/panel/marca";
import { crearSolar, opciones } from "../solar/acciones";
import { crearProyecto, guardarProyecto } from "./acciones";
import "@voltac/core/panel/gestion.css";

export const PRODUCTOS = ["Quantycs Tools", "Quantycs Maintenance", "Quantycs Digital Twins", "Quantycs Projects", "Software a la medida"];

export function FormularioProyecto({ proyecto: p, empresas, empresa, lead, estudio, alCerrar }: { proyecto?: Proyecto; lead?: number | null; estudio?: number | null; empresas: { id: number; nombre: string }[]; empresa?: number; alCerrar: () => void }) {
  const router = useRouter();
  const marca = useMarca();
  const solar = marca === "energy";
  const [elegir, setElegir] = React.useState<Awaited<ReturnType<typeof opciones>>>({ estudios: [], leads: [] });
  const [origen, setOrigen] = React.useState({ estudio_id: "", lead_id: "" });
  const [inicio] = React.useState(() => ({ nombre: p?.nombre ?? "", tipo: (p?.tipo ?? (solar ? "fv_red" : "piloto")) as TipoProyecto, empresa_id: String(p?.empresa_id ?? empresa ?? ""), producto: p?.producto ?? "", estado: (p?.estado ?? "planeado") as EstadoProyecto, inicia: p?.inicia ?? hoy(), termina: p?.termina ?? "", objetivo: p?.objetivo ?? "", responsable: p?.responsable ?? "" }));
  const [f, setF] = React.useState(inicio);
  const [plantilla, setPlantilla] = React.useState(true);
  const [error, setError] = React.useState("");
  const [guardando, setGuardando] = React.useState(false);
  const lista = React.useId();
  const pon = (c: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [c]: e.target.value });
  /** Un estudio o un lead ya dicen de quién es y qué clase de sistema quiere. */
  const desde = (lista: typeof elegir, estudio_id: string, lead_id: string) => {
    const e = lista.estudios.find((x) => String(x.id) === estudio_id);
    const l = lista.leads.find((x) => String(x.id) === (lead_id || String(e?.lead_id ?? "")));
    setOrigen({ estudio_id, lead_id: l ? String(l.id) : "" });
    const tipo = e ? ({ "on-grid": "fv_red", hibrido: "fv_hibrido", aislado: "fv_aislado" } as const)[e.modalidad] : l ? ({ Hibrido: "fv_hibrido", Aislado: "fv_aislado" } as const)[l.objetivo ?? ""] : undefined;
    setF((antes) => ({ ...antes, tipo: tipo ?? antes.tipo, nombre: antes.nombre || (l ? `Sistema solar de ${l.nombre}` : "") }));
  };
  React.useEffect(() => {
    if (!solar || p) return;
    void opciones().then((o) => {
      setElegir(o);
      const suyo = estudio ?? o.estudios.find((e) => lead && e.lead_id === lead)?.id;
      if (suyo || lead) desde(o, String(suyo ?? ""), String(lead ?? ""));
    }).catch(() => {});
    // Solo al abrir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    const datos = { ...f, empresa_id: Number(f.empresa_id) || null };
    const r = await (p ? guardarProyecto(p.id, datos) : solar ? crearSolar({ ...datos, estudio_id: Number(origen.estudio_id) || null, lead_id: Number(origen.lead_id) || null }, plantilla) : crearProyecto(datos, plantilla)).catch(() => ({ error: "No hay conexión. Intenta de nuevo.", id: undefined }));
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
          <div className="ges-clases col-span-2" data-pares={solar || undefined} role="group" aria-label="Qué clase de proyecto es">
            {tiposDe(marca).map((t) => (
              <button key={t} type="button" aria-pressed={f.tipo === t} onClick={() => setF({ ...f, tipo: t })} style={f.tipo === t ? { background: TIPO[t].fondo, color: TIPO[t].tinta } : undefined}>
                <b>{TIPO[t].nombre}</b>
                <span>{TIPO[t].que}</span>
              </button>
            ))}
          </div>
          {solar && !p && f.tipo !== "fv_mantenimiento" && (
            <Campo rotulo="Estudio de dimensionamiento"><select value={origen.estudio_id} onChange={(e) => desde(elegir, e.target.value, "")} className={CAMPO}><option value="">Sin estudio</option>{elegir.estudios.map((e) => <option key={e.id} value={e.id}>{[e.titulo, e.lead].filter(Boolean).join(", ")}</option>)}</select></Campo>
          )}
          {solar && !p && <Campo rotulo="Lead" className={f.tipo === "fv_mantenimiento" ? "col-span-2" : undefined}><select value={origen.lead_id} onChange={(e) => desde(elegir, origen.estudio_id, e.target.value)} className={CAMPO}><option value="">No viene de un lead</option>{elegir.leads.map((l) => <option key={l.id} value={l.id}>{l.nombre}</option>)}</select></Campo>}
          <Campo rotulo="Nombre" className="col-span-2"><input value={f.nombre} onChange={pon("nombre")} placeholder={solar ? "Sistema solar de la bodega principal" : "Piloto de Quantycs Tools"} className={CAMPO} /></Campo>
          <Campo rotulo={solar ? "Cliente" : "Empresa"} className={solar ? "col-span-2" : undefined}><select value={f.empresa_id} onChange={pon("empresa_id")} className={CAMPO}><option value="">{solar ? (origen.lead_id ? "El del lead" : "Sin cliente todavía") : "Interno, sin empresa"}</option>{empresas.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}</select></Campo>
          {!solar && <Campo rotulo="Producto"><input list={lista} value={f.producto} onChange={pon("producto")} className={CAMPO} /></Campo>}
          <datalist id={lista}>{PRODUCTOS.map((x) => <option key={x} value={x} />)}</datalist>
          <Campo rotulo="Empieza"><input type="date" value={f.inicia} onChange={pon("inicia")} className={CAMPO} /></Campo>
          <Campo rotulo={p || !plantilla ? "Termina" : "Termina (vacío: según el cronograma)"}><input type="date" value={f.termina} onChange={pon("termina")} className={CAMPO} /></Campo>
          {p && <Campo rotulo="Estado"><select value={f.estado} onChange={pon("estado")} className={CAMPO}>{Object.entries(ESTADOS_PROYECTO).map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></Campo>}
          <Campo rotulo="Responsable"><input value={f.responsable} onChange={pon("responsable")} className={CAMPO} /></Campo>
          <Campo rotulo="Para qué se hace" className="col-span-2"><textarea rows={3} value={f.objetivo} onChange={pon("objetivo")} placeholder={solar ? "Bajar la factura, tener respaldo, llevar energía a un sitio sin red…" : "Qué tiene que pasar para decir que salió bien"} className={CAMPO} /></Campo>
          {!p && <label className="col-span-2 flex min-h-11 items-center gap-2.5 text-sm font-medium"><input type="checkbox" checked={plantilla} onChange={(e) => setPlantilla(e.target.checked)} className="h-4 w-4" /> Empezar con el cronograma sugerido de {TIPO[f.tipo].nombre.toLowerCase()}</label>}
        </div>
        <PieFormulario guardando={guardando} texto={p ? "Guardar" : "Crear proyecto"} error={error} />
      </form>
    </Ventana>
  );
}
