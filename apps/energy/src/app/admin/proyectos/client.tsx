"use client";

import * as React from "react";
import Image from "next/image";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { avisar, confirmar, confirmarConClave, mensajeDe } from "@voltac/core/dialogos";
import { BotonIcono, CAMPO, Campo, PieFormulario, Ventana } from "@voltac/core/piezas";
import { Portada } from "@voltac/core/panel/Portada";
import { cn } from "@/lib/utils";
import { createProject, deleteProject, togglePublishProject, updateProject } from "./actions";

interface Proyecto {
  id: number;
  name: string;
  power: number;
  powerUnit: string;
  connectionType: string;
  status: string;
  dateExecuted: string;
  projectType: string;
  city: string;
  department: string;
  kwValue: number;
  co2calc: number;
  savingsCalc: number;
  imageUrl: string | null;
  isPublished: number;
  reductionPercent: string | null;
  roiRange: string | null;
}

const TOPE = 6;
const DONDE = ["Residencial", "Comercial", "Industrial"];
const CONEXION = ["Conectado a la red", "Aislados", "Híbridos"];
const ESTADOS = ["Ejecutado", "En Ejecución"];
const BOTON = "grid min-h-11 min-w-11 place-items-center rounded-lg";
const cifra = (n: unknown, max = 0) => (Number(n) || 0).toLocaleString("es-CO", { maximumFractionDigits: max });

export default function ProyectosClient({ proyectos }: { proyectos: Proyecto[] }) {
  const [abrir, setAbrir] = React.useState<{ proyecto?: Proyecto } | null>(null);
  const publicados = proyectos.filter((p) => p.isPublished).length;

  const alternar = (p: Proyecto) => {
    if (!p.isPublished && publicados >= TOPE) return avisar(`En la página caben ${TOPE}. Oculta uno para mostrar este.`, "mal");
    void confirmar({
      titulo: p.isPublished ? "¿Quitarlo de la página?" : "¿Publicarlo en la página?",
      texto: p.isPublished ? "Queda aquí y se puede volver a publicar." : "Lo verá cualquiera que entre a Proyectos.",
      aceptar: p.isPublished ? "Ocultar" : "Publicar",
      hacer: async () => {
        const r = await togglePublishProject(p.id, !!p.isPublished);
        if (!r.success) return r.error;
        avisar(p.isPublished ? "Ya no sale en la página." : "Publicado.");
      },
    });
  };
  const borrar = (p: Proyecto) =>
    confirmarConClave({
      titulo: `¿Borrar «${p.name}»?`,
      texto: p.isPublished ? "Desaparece de la página y no se puede recuperar. Si solo quieres esconderlo, ocúltalo." : "No se puede recuperar.",
      aceptar: "Borrar para siempre",
      hacer: async (clave) => {
        const r = await deleteProject(p.id, clave);
        if (!r.success) return r.error;
        avisar("Proyecto borrado.");
      },
    });

  return (
    <div className="space-y-6">
      <div className="pnl-cartel flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-secondary">Proyectos publicados</h1>
          <p className="mt-1 text-sm text-secondary/60">Las instalaciones que se ven en la página. {publicados} de {TOPE} publicadas.</p>
        </div>
        <button type="button" onClick={() => setAbrir({})} className="inline-flex h-11 shrink-0 items-center gap-2 rounded-lg bg-primary px-6 text-sm font-semibold text-white"><Plus size={18} /> Nuevo proyecto</button>
      </div>

      {proyectos.length === 0 ? (
        <p className="rounded-xl border-2 border-dashed border-border px-6 py-16 text-center text-muted-foreground">Todavía no hay proyectos. El primero puede ser una instalación que ya entregaron.</p>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {proyectos.map((p) => (
            <article key={p.id} className="pnl-proyecto overflow-hidden rounded-2xl border border-border bg-white">
              <button type="button" onClick={() => setAbrir({ proyecto: p })} aria-label={`Editar ${p.name}`} className="relative block h-48 bg-secondary/10">
                {p.imageUrl ? <Image src={p.imageUrl} alt="" fill sizes="(max-width: 768px) 100vw, 33vw" className="object-cover" /> : <span className="grid h-full place-items-center text-sm text-muted-foreground">Sin foto</span>}
              </button>
              <div className="space-y-1.5 p-5">
                <span className={cn("inline-block rounded-full border px-2.5 py-1 text-xs font-medium", p.isPublished ? "border-green-200 bg-green-100 text-green-700" : "border-gray-200 bg-gray-100 text-gray-600")}>{p.isPublished ? "Publicado" : "Oculto"}</span>
                <h2 className="text-lg font-bold leading-tight text-secondary">{p.name}</h2>
                <p className="text-sm text-muted-foreground">{[p.city, p.department].filter(Boolean).join(", ")}. {cifra(p.power, 2)} {p.powerUnit}, {p.connectionType?.toLowerCase()}.</p>
                <p className="text-sm text-muted-foreground">Calculado: evita {cifra(p.co2calc, 1)} t de CO₂ y ahorra ${cifra(p.savingsCalc)} al año.</p>
              </div>
              <div className="mt-auto flex items-center gap-1 border-t border-border px-3 py-2">
                <button type="button" onClick={() => alternar(p)} className="mr-auto min-h-11 rounded-lg px-3 text-sm font-semibold text-primary hover:bg-secondary/5">{p.isPublished ? "Ocultar" : "Publicar"}</button>
                <BotonIcono titulo={`Editar ${p.name}`} className={cn(BOTON, "text-secondary hover:bg-secondary/10")} onClick={() => setAbrir({ proyecto: p })}><Pencil size={18} /></BotonIcono>
                <BotonIcono titulo={`Borrar ${p.name}`} className={cn(BOTON, "text-red-600 hover:bg-red-100")} onClick={() => void borrar(p)}><Trash2 size={18} /></BotonIcono>
              </div>
            </article>
          ))}
        </div>
      )}
      {abrir && <Formulario proyecto={abrir.proyecto} alCerrar={() => setAbrir(null)} />}
    </div>
  );
}

function Formulario({ proyecto: p, alCerrar }: { proyecto?: Proyecto; alCerrar: () => void }) {
  const [inicio] = React.useState(() => ({
    name: p?.name ?? "", power: String(p?.power ?? ""), powerUnit: p?.powerUnit ?? "kWp", kwValue: String(p?.kwValue ?? ""), projectType: p?.projectType ?? DONDE[0], connectionType: p?.connectionType ?? CONEXION[0],
    city: p?.city ?? "", department: p?.department ?? "", reductionPercent: String(p?.reductionPercent ?? ""), roiRange: p?.roiRange ?? "", status: p?.status ?? ESTADOS[0], dateExecuted: p?.dateExecuted ?? "",
  }));
  const [f, setF] = React.useState(inicio);
  const [foto, setFoto] = React.useState<File | string | null>(p?.imageUrl ?? null);
  const [error, setError] = React.useState("");
  const [guardando, setGuardando] = React.useState(false);
  type Clave = keyof typeof f;
  const pon = (c: Clave) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [c]: e.target.value });
  const texto = (rotulo: string, c: Clave, pista?: string, numero?: boolean) => (
    <Campo rotulo={rotulo}><input required type={numero ? "number" : "text"} step="any" min={numero ? 0 : undefined} inputMode={numero ? "decimal" : undefined} value={f[c]} onChange={pon(c)} placeholder={pista} className={CAMPO} /></Campo>
  );
  const lista = (rotulo: string, c: Clave, valores: string[]) => (
    <Campo rotulo={rotulo}><select value={f[c]} onChange={pon(c)} className={CAMPO}>{[...new Set([...valores, f[c]])].map((v) => <option key={v}>{v}</option>)}</select></Campo>
  );

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!foto) return setError("Falta la foto.");
    const datos = new FormData();
    for (const [k, v] of Object.entries(f)) datos.set(k, v);
    if (foto instanceof File) datos.set("file", foto);
    setGuardando(true);
    setError("");
    try {
      const r = p ? await updateProject(p.id, datos) : await createProject(datos);
      if (!r.success) throw new Error(r.error);
      avisar(p?.isPublished ? "Cambios publicados." : "Guardado. Cuando quieras, publícalo.");
      alCerrar();
    } catch (x) {
      setError(mensajeDe(x));
      setGuardando(false);
    }
  };

  return (
    <Ventana titulo={p ? "Editar proyecto" : "Nuevo proyecto"} detalle={p && (p.isPublished ? "Está en la página: lo que guardes se ve de una vez." : "Oculto: solo se ve aquí.")} cambios={JSON.stringify(f) !== JSON.stringify(inicio) || foto !== (p?.imageUrl ?? null)} alCerrar={alCerrar}>
      <form onSubmit={(e) => void guardar(e)}>
        <div className="pnl-hoja-cuerpo space-y-5 p-6">
          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-5">
              {texto("Nombre", "name", "Ej.: Planta solar del centro comercial")}
              <div className="grid grid-cols-2 gap-4">
                {texto("Potencia", "power", undefined, true)}
                {lista("Unidad", "powerUnit", ["kWp", "kW", "W", "MW"])}
              </div>
              {texto("Valor del kWh, en pesos", "kwValue", "Con él se calcula el ahorro", true)}
            </div>
            <Portada rotulo="Foto" actual={typeof foto === "string" ? foto : null} alElegir={setFoto} alQuitar={() => setFoto(null)} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            {lista("Dónde se instaló", "projectType", DONDE)}
            {lista("Conexión", "connectionType", CONEXION)}
            {texto("Municipio", "city")}
            {texto("Departamento", "department")}
            {texto("Ahorro en la factura (%)", "reductionPercent", undefined, true)}
            {texto("En cuánto se paga", "roiRange", "Ej.: 4 a 5 años")}
            {lista("Estado", "status", ESTADOS)}
            {texto("Fecha", "dateExecuted", "Ej.: Septiembre 2025")}
          </div>
        </div>
        <PieFormulario guardando={guardando} texto="Guardar" error={error} />
      </form>
    </Ventana>
  );
}
