"use client";

import * as React from "react";
import { Download, MessageCircle, Plus, Trash2 } from "lucide-react";
import { enlaceWhatsApp } from "@voltac/core/contacto";
import { avisar, confirmarConClave } from "@voltac/core/dialogos";
import { diaDe, verDia } from "@voltac/core/fechas";
import { Buscador, contiene } from "@voltac/core/piezas";
import { ETAPAS, PRIORIDADES, etapaDe } from "@voltac/core/prospectos/etapas";
import { cn } from "@voltac/core/utils";
import { budgetLabel } from "@voltac/core/prospectos/presupuestos";
import LeadCreateModal from "./LeadCreateModal";
import LeadDetailModal from "./LeadDetailModal";
import { archivarLeads } from "./acciones";
import { COLOR_ETAPA, abierto, correoDe, cotizado, descargarCSV, pendiente, sinContactar, toca, type Lead } from "@voltac/core/prospectos/comun";
import { mover } from "./mover";

/** Lo que se puede mirar aparte con un toque en su cifra. */
const GRUPOS: Record<string, { rotulo: string; es: (l: Lead) => boolean; alerta?: boolean }> = {
  abiertos: { rotulo: "Abiertos", es: abierto },
  nuevos: { rotulo: "Sin contactar", es: sinContactar, alerta: true },
  seguimiento: { rotulo: "Seguimiento para hoy", es: toca, alerta: true },
  cotizados: { rotulo: "Con cotización", es: cotizado },
};

const FILTRO = "rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground";
const nadie = "Sin asignar";

export default function LeadsClient({
  leads,
  tipos,
  personas,
  cotiza,
  abrir,
  ver,
  whatsappActivo,
}: {
  leads: Lead[];
  /** Lo que alguien puede necesitar, con el mismo nombre que le da la página. */
  tipos: string[];
  /** Quiénes atienden leads en este panel. */
  personas: string[];
  cotiza: boolean;
  /** Se llegó con un enlace a uno concreto. */
  abrir: number | null;
  /** Un grupo de `GRUPOS`: se llega desde Inicio a lo que está pendiente. */
  ver: string;
  whatsappActivo: boolean;
}) {
  const [vista, setVista] = React.useState<"tablero" | "lista">("tablero");
  const [ficha, setFicha] = React.useState<number | null>(abrir);
  const [creando, setCreando] = React.useState(false);
  const [busca, setBusca] = React.useState("");
  const [grupo, setGrupo] = React.useState(ver in GRUPOS ? ver : "");
  const [f, setF] = React.useState({ etapa: "", tipo: "", prioridad: "", responsable: "" });
  const [marcados, setMarcados] = React.useState<number[]>([]);
  const [sobre, setSobre] = React.useState("");

  const abierta = leads.find((l) => l.id === ficha);
  React.useEffect(() => {
    if (!abrir) return;
    window.history.replaceState(null, "", window.location.pathname);
    if (!leads.some((l) => l.id === abrir)) avisar("Ese lead ya no está. Puede estar en la papelera.", "mal");
    // Solo al llegar: después la lista cambia y ese aviso ya no viene al caso.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const hallados = leads.filter(
    (l) =>
      contiene(busca, l.fullName, l.company, l.phone, l.email, l.requirement, `#${l.id}`) &&
      (!grupo || GRUPOS[grupo].es(l)) &&
      (!f.etapa || etapaDe(l.stage) === f.etapa) &&
      (!f.tipo || !!l.projectType?.includes(f.tipo)) &&
      (!f.prioridad || l.priority === f.prioridad) &&
      (!f.responsable || (l.assignedTo || nadie) === f.responsable),
  );
  const filtrando = !!(busca || grupo || f.etapa || f.tipo || f.prioridad || f.responsable);
  const limpiar = () => {
    setBusca("");
    setGrupo("");
    setF({ etapa: "", tipo: "", prioridad: "", responsable: "" });
  };

  const ganados = leads.filter((l) => etapaDe(l.stage) === "Ganado").length;
  const cerrados = leads.filter((l) => !abierto(l)).length;
  const elegidos = marcados.filter((id) => hallados.some((l) => l.id === id));

  const archivar = () =>
    confirmarConClave({
      titulo: elegidos.length === 1 ? "¿Pasar este lead a la papelera?" : `¿Pasar ${elegidos.length} leads a la papelera?`,
      texto: "Salen de aquí con su historial. Se pueden recuperar desde Ajustes, en Papelera.",
      aceptar: "Pasar a la papelera",
      hacer: async (clave) => {
        const { error } = await archivarLeads(elegidos, clave);
        if (error) return error;
        setMarcados([]);
        avisar("Quedaron en la papelera.");
      },
    });

  const exportar = () =>
    descargarCSV(
      [
        ["Número", "Llegó", "Origen", "Nombre", "Empresa", "Teléfono", "Correo", "Qué necesita", "Qué pidió", "Presupuesto", "Etapa", "Estado", "Prioridad", "Responsable", "Seguimiento", "Cerrado", "Motivo"],
        ...hallados.map((l) => [
          l.id, diaDe(l.createdAt), l.source, l.fullName, l.company, l.phone, correoDe(l), l.projectType, l.requirement || l.message, budgetLabel(l.budget),
          etapaDe(l.stage), l.status, l.priority, l.assignedTo, l.followUpDate?.slice(0, 10), l.closedAt ? diaDe(l.closedAt) : "", l.lostReason,
        ]),
      ],
      "leads",
    );

  return (
    <div className="space-y-6 pb-12">
      <div className="pnl-cartel flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-secondary">Leads</h1>
          <p className="text-secondary/60">Quién preguntó, en qué va cada uno y qué sigue.</p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button type="button" onClick={exportar} className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-primary px-6 text-sm font-semibold text-primary">
            <Download size={18} /> Exportar
          </button>
          <button type="button" onClick={() => setCreando(true)} className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-sm font-semibold text-white">
            <Plus size={18} /> Agregar lead
          </button>
        </div>
      </div>

      <div className="pnl-cifras grid grid-cols-2 gap-4 lg:grid-cols-5">
        {Object.entries(GRUPOS).map(([clave, g]) => {
          const cuantos = leads.filter(g.es).length;
          return (
            <button key={clave} type="button" aria-pressed={grupo === clave} onClick={() => setGrupo(grupo === clave ? "" : clave)} className="rounded-xl border border-border bg-white p-5 text-left">
              <span className="block text-xs font-medium text-muted-foreground">{g.rotulo}</span>
              <span className={cn("mt-1 block text-3xl font-bold", g.alerta && cuantos ? "text-orange-700" : "text-foreground")}>{cuantos}</span>
            </button>
          );
        })}
        <div className="rounded-xl border border-border bg-white p-5">
          <span className="block text-xs font-medium text-muted-foreground">Ganados de los cerrados</span>
          <span className="mt-1 block text-3xl font-bold text-foreground">{cerrados ? `${ganados} de ${cerrados}` : "Ninguno"}</span>
        </div>
      </div>

      <div className="pnl-filtrar flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="pnl-segmentos flex shrink-0 overflow-hidden rounded-lg border border-border">
          {(["tablero", "lista"] as const).map((v) => (
            <button key={v} type="button" aria-pressed={vista === v} onClick={() => setVista(v)} className={cn("px-4 py-2 text-sm font-medium transition-colors", vista === v ? "bg-secondary text-white" : "text-muted-foreground hover:bg-secondary/5")}>
              {v === "tablero" ? "Tablero" : "Lista"}
            </button>
          ))}
        </div>
        <Buscador valor={busca} alCambiar={setBusca} pista="Buscar por nombre, empresa o teléfono" />
        <div className="grid grid-cols-2 gap-2 lg:flex">
          {vista === "lista" && (
            <select aria-label="Filtrar por etapa" value={f.etapa} onChange={(e) => setF({ ...f, etapa: e.target.value })} className={FILTRO}>
              <option value="">Etapa</option>
              {ETAPAS.map((e) => <option key={e}>{e}</option>)}
            </select>
          )}
          <select aria-label="Filtrar por lo que necesita" value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value })} className={cn(FILTRO, "lg:max-w-48")}>
            <option value="">Qué necesita</option>
            {[...new Set([...tipos, ...leads.map((l) => l.projectType ?? "").filter((t) => t && !tipos.some((x) => t.includes(x)))])].map((t) => <option key={t}>{t}</option>)}
          </select>
          <select aria-label="Filtrar por prioridad" value={f.prioridad} onChange={(e) => setF({ ...f, prioridad: e.target.value })} className={FILTRO}>
            <option value="">Prioridad</option>
            {PRIORIDADES.map((p) => <option key={p}>{p}</option>)}
          </select>
          <select aria-label="Filtrar por responsable" value={f.responsable} onChange={(e) => setF({ ...f, responsable: e.target.value })} className={cn(FILTRO, "lg:max-w-44")}>
            <option value="">Responsable</option>
            {[...new Set([nadie, ...personas, ...leads.map((l) => l.assignedTo || nadie)])].map((p) => <option key={p}>{p}</option>)}
          </select>
        </div>
      </div>

      {filtrando && (
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
          {hallados.length} de {leads.length} leads
          <button type="button" onClick={limpiar} className="py-1 font-semibold text-primary underline underline-offset-4">Ver todos</button>
        </p>
      )}

      {leads.length === 0 ? (
        <p className="rounded-xl border-2 border-dashed border-border px-6 py-16 text-center text-muted-foreground">Todavía no hay leads. Los que escriban en la página llegan aquí solos.</p>
      ) : vista === "tablero" ? (
        <div className="pnl-tablero flex gap-4 overflow-x-auto pb-4">
          {ETAPAS.map((etapa) => {
            // Lo que urge va arriba; el resto, del más nuevo al más viejo.
            const suyos = hallados.filter((l) => etapaDe(l.stage) === etapa).sort((a, b) => Number(!!pendiente(b)?.urge) - Number(!!pendiente(a)?.urge));
            return (
              <section
                key={etapa}
                aria-label={etapa}
                onDragOver={(e) => {
                  e.preventDefault();
                  setSobre(etapa);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) setSobre("");
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setSobre("");
                  const lead = leads.find((l) => l.id === Number(e.dataTransfer.getData("text/plain")));
                  if (lead) void mover(lead, etapa);
                }}
                className={cn("w-72 flex-shrink-0 rounded-xl transition-shadow", !suyos.length && "pnl-solo-ancho", sobre === etapa && "ring-2 ring-primary ring-offset-4")}
              >
                <div className={cn("mb-3 flex items-center justify-between rounded-lg border px-3 py-2 text-sm font-semibold", COLOR_ETAPA[etapa])}>
                  <h2>{etapa}</h2>
                  <span className="rounded-full bg-white/60 px-2 py-0.5 text-xs">{suyos.length}</span>
                </div>
                <div className="space-y-3">
                  {suyos.length === 0 && <p className="rounded-xl border-2 border-dashed border-border p-4 text-center text-xs text-muted-foreground">{filtrando ? "Ninguno coincide" : "Ninguno por ahora"}</p>}
                  {suyos.map((l) => <Tarjeta key={l.id} lead={l} alAbrir={() => setFicha(l.id)} />)}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="pnl-marco overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
          {elegidos.length > 0 && (
            <div className="pnl-seleccion flex items-center justify-between px-6 py-3">
              <span className="text-sm font-bold">{elegidos.length === 1 ? "1 lead elegido" : `${elegidos.length} leads elegidos`}</span>
              <button type="button" onClick={() => void archivar()} className="inline-flex h-9 items-center gap-2 rounded-lg bg-red-600 px-4 text-sm font-semibold text-white">
                <Trash2 size={15} /> A la papelera
              </button>
            </div>
          )}
          <div className="overflow-x-auto">
            <table className="pnl-tabla w-full text-left text-sm">
              <thead className="border-b border-border text-xs font-medium text-muted-foreground">
                <tr>
                  <th className="w-10 px-6 py-4 text-center">
                    <input
                      type="checkbox"
                      aria-label="Elegir todos"
                      className="h-4 w-4 cursor-pointer accent-primary"
                      checked={hallados.length > 0 && elegidos.length === hallados.length}
                      onChange={(e) => setMarcados(e.target.checked ? hallados.map((l) => l.id) : [])}
                    />
                  </th>
                  <th className="px-6 py-4">Quién</th>
                  <th className="px-6 py-4">Llegó</th>
                  <th className="px-6 py-4">Etapa</th>
                  <th className="px-6 py-4">Qué necesita</th>
                  <th className="px-6 py-4">Pendiente</th>
                  <th className="px-6 py-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {hallados.length === 0 && (
                  <tr><td colSpan={7} className="px-6 py-12 text-center text-muted-foreground">Ningún lead coincide.</td></tr>
                )}
                {hallados.map((l) => {
                  const p = pendiente(l);
                  return (
                    <tr key={l.id} className="cursor-pointer" onClick={() => setFicha(l.id)}>
                      <td data-rol="marcar" className="px-6 py-4 text-center" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          aria-label={`Elegir a ${l.fullName}`}
                          className="h-4 w-4 cursor-pointer accent-primary"
                          checked={marcados.includes(l.id)}
                          onChange={(e) => setMarcados(e.target.checked ? [...marcados, l.id] : marcados.filter((x) => x !== l.id))}
                        />
                      </td>
                      <td data-rol="titulo" className="px-6 py-4">
                        <Quien lead={l} />
                      </td>
                      <td data-rol="clave" className="whitespace-nowrap px-6 py-4 text-muted-foreground">
                        {verDia(diaDe(l.createdAt))}
                        <span className="block text-xs">{l.source}</span>
                      </td>
                      <td data-rol="ancho" className="px-6 py-4" onClick={(e) => e.stopPropagation()}>
                        <SelectorEtapa lead={l} />
                      </td>
                      <td data-t="Necesita" className="px-6 py-4">{l.projectType || <span className="text-muted-foreground">Sin clasificar</span>}</td>
                      <td data-t="Pendiente" className="px-6 py-4">
                        <span className={p?.urge ? "font-semibold text-orange-700" : "text-muted-foreground"}>{p?.texto ?? (abierto(l) ? "Nada por ahora" : (l.lostReason ?? "Cerrado"))}</span>
                      </td>
                      <td data-rol="acciones" className="px-6 py-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1.5">
                          <Escribirle lead={l} />
                          <button type="button" onClick={() => setFicha(l.id)} className="inline-flex min-h-9 items-center justify-center rounded-lg border border-border px-4 text-sm font-semibold text-primary hover:bg-secondary/5">Abrir</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {abierta && (
        <LeadDetailModal key={abierta.id} tipos={tipos} lead={abierta} todos={leads} personas={personas} cotiza={cotiza} whatsappActivo={whatsappActivo} alAbrir={setFicha} alCerrar={() => setFicha(null)} />
      )}
      {creando && (
        <LeadCreateModal
          tipos={tipos}
          alCerrar={() => setCreando(false)}
          alAbrir={(id) => {
            setCreando(false);
            setFicha(id);
          }}
        />
      )}
    </div>
  );
}

function Quien({ lead: l }: { lead: Lead }) {
  return (
    <>
      <span className="flex items-center gap-2">
        {l.fullName}
        {l.priority === "Alta" && abierto(l) && <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">Alta</span>}
      </span>
      <span className="block text-sm font-normal text-muted-foreground">{l.company || l.phone || correoDe(l)}</span>
    </>
  );
}

function SelectorEtapa({ lead }: { lead: Lead }) {
  const etapa = etapaDe(lead.stage);
  return (
    <select aria-label={`Etapa de ${lead.fullName}`} value={etapa} onChange={(e) => void mover(lead, e.target.value)} className={cn("rounded-lg border px-2 py-1.5 text-sm font-semibold", COLOR_ETAPA[etapa])}>
      {!ETAPAS.includes(etapa) && <option>{etapa}</option>}
      {ETAPAS.map((e) => <option key={e}>{e}</option>)}
    </select>
  );
}

function Escribirle({ lead }: { lead: Lead }) {
  const enlace = enlaceWhatsApp(lead.phone, `Hola, ${lead.fullName.split(" ")[0]}. Le escribo de Voltac.`);
  if (!enlace) return null;
  return (
    <a href={enlace} target="_blank" rel="noreferrer" title="Escribirle por WhatsApp" aria-label={`Escribirle a ${lead.fullName} por WhatsApp`} className="rounded-lg p-2 text-green-600 hover:bg-green-100">
      <MessageCircle size={17} />
    </a>
  );
}

function Tarjeta({ lead: l, alAbrir }: { lead: Lead; alAbrir: () => void }) {
  const p = pendiente(l);
  return (
    <article draggable onDragStart={(e) => e.dataTransfer.setData("text/plain", String(l.id))} className="cursor-grab rounded-xl border border-border bg-background p-4 shadow-sm active:cursor-grabbing">
      <button type="button" onClick={alAbrir} className="w-full text-left">
        <span className="block text-base font-semibold leading-tight text-foreground"><Quien lead={l} /></span>
        {l.projectType && <span className="mt-2 block text-sm text-foreground">{l.projectType}</span>}
        <span className={cn("mt-2 block text-xs", p?.urge ? "font-semibold text-orange-700" : "text-muted-foreground")}>{p?.texto ?? l.lostReason ?? `Llegó el ${verDia(diaDe(l.createdAt))}`}</span>
      </button>
      <div className="mt-3 flex items-center gap-1.5">
        <SelectorEtapa lead={l} />
        <span className="ml-auto"><Escribirle lead={l} /></span>
      </div>
    </article>
  );
}
