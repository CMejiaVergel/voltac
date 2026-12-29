"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarClock, FileText, HardHat, SunMedium, Loader2, Mail, MessageCircle, Pencil, Phone, Send, X } from "lucide-react";
import { dinero, COLOR_ESTADO } from "@voltac/core/accounting/comun";
import { enlaceWhatsApp, mismoContacto } from "@voltac/core/contacto";
import { avisar, confirmar, preguntar } from "@voltac/core/dialogos";
import { hoy, sumarDias, verDia, diaDe, verInstante } from "@voltac/core/fechas";
import WhatsAppContacto from "@voltac/core/ia-assistant/ui/WhatsAppContacto";
import { CAMPO, Campo, Fallo } from "@voltac/core/piezas";
import { ESTADOS, ETAPAS, PRIORIDADES, cerrada, etapaDe } from "@voltac/core/prospectos/etapas";
import { cn } from "@voltac/core/utils";
import { BUDGET_RANGES, budgetLabel } from "@voltac/core/prospectos/presupuestos";
import { anotar, guardarLead, prepararCotizacion, unirLeads } from "./acciones";
import { useMarca } from "@voltac/core/panel/marca";
import { SOLAR, correoDe, pendiente, verSolar, type Lead } from "@voltac/core/prospectos/comun";
import { mover } from "./mover";

const BOTON = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors disabled:opacity-60";
const LLENO = cn(BOTON, "bg-primary text-white hover:bg-primary/90");
const LINEA = cn(BOTON, "border border-border text-foreground hover:bg-secondary/5");

/** Qué sigue en cada etapa. Lo que lleva a cotizar solo le sale a quien puede hacerlo. */
const SIGUE: Record<string, { texto: string; pasos: [etapa: string, boton: string][]; cotiza?: boolean }> = {
  "Nuevo Prospecto": { texto: "Nadie le ha escrito todavía. Mientras más pronto, más fácil responde.", pasos: [["Contactado", "Ya lo contacté"]] },
  Contactado: { texto: "Está por responder. Cuando lo haga, pregúntale qué necesita.", pasos: [["En análisis", "Ya respondió"], ["Reunión Agendada", "Agendar reunión"]] },
  "En análisis": { texto: "Ya se sabe qué necesita. Sigue una reunión o, si está claro, la cotización.", pasos: [["Reunión Agendada", "Agendar reunión"]], cotiza: true },
  "Reunión Agendada": { texto: "Después de la reunión sigue la cotización.", pasos: [], cotiza: true },
  "Cotización Enviada": { texto: "Tiene la cotización y está decidiendo.", pasos: [["Ganado", "La aceptó"], ["Negociación", "Quiere negociar"]] },
  Negociación: { texto: "Se están ajustando el alcance o el precio.", pasos: [["Ganado", "Cerrar como ganado"]], cotiza: true },
};

export default function LeadDetailModal({
  lead,
  tipos,
  todos,
  personas,
  cotiza,
  whatsappActivo,
  alAbrir,
  alCerrar,
}: {
  lead: Lead;
  tipos: string[];
  todos: Lead[];
  personas: string[];
  /** Si quien mira puede entrar a contabilidad. */
  cotiza: boolean;
  whatsappActivo: boolean;
  alAbrir: (id: number) => void;
  alCerrar: () => void;
}) {
  const router = useRouter();
  const marca = useMarca();
  const solar = marca === "energy";
  const [editando, setEditando] = React.useState(false);
  const [nota, setNota] = React.useState("");
  const [ocupado, setOcupado] = React.useState<"" | "nota" | "cotizar" | "etapa">("");
  const titulo = React.useId();

  const etapa = etapaDe(lead.stage);
  const cerrado = cerrada(etapa);
  const sigue = SIGUE[etapa];
  const alerta = pendiente(lead);
  const repetidos = todos.filter((l) => l.id !== lead.id && mismoContacto(l, lead));
  const sinCotizar = lead.cotizaciones.length === 0;

  const cerrar = React.useCallback(async () => {
    const pierde = nota.trim() || editando;
    if (pierde && !(await confirmar({ titulo: "¿Cerrar sin guardar?", texto: "Se pierde lo que escribiste.", aceptar: "Cerrar sin guardar", peligro: true }))) return;
    alCerrar();
  }, [nota, editando, alCerrar]);
  React.useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("dialog[open]")) void cerrar();
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [cerrar]);

  const pasar = async (a: string) => {
    setOcupado("etapa");
    await mover(lead, a);
    setOcupado("");
  };

  const cotizar = async () => {
    setOcupado("cotizar");
    const { id, error } = await prepararCotizacion(lead.id);
    if (id) return router.push(`/admin/accounting/cotizaciones?cliente=${id}&lead=${marca}:${lead.id}`);
    setOcupado("");
    avisar(error ?? "No se pudo preparar la cotización.", "mal");
  };

  const guardarNota = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nota.trim()) return;
    setOcupado("nota");
    const { error } = await anotar(lead.id, nota);
    setOcupado("");
    if (error) return avisar(error, "mal");
    setNota("");
  };

  const ponerFecha = () =>
    preguntar({
      titulo: "¿Cuándo hay que retomarlo?",
      texto: "Ese día aparece entre los pendientes. Vacío, se quita la fecha.",
      aceptar: "Guardar fecha",
      campo: { etiqueta: "Fecha", tipo: "date", valor: lead.followUpDate?.slice(0, 10) || sumarDias(hoy(), 1), vacio: true },
      hacer: async (followUpDate) => (await guardarLead(lead.id, { followUpDate })).error,
    });

  const unir = (otro: Lead) =>
    confirmar({
      titulo: `¿Unir el lead #${otro.id} con este?`,
      texto: "Su historial, sus tareas y sus cotizaciones pasan a esta ficha. La otra queda en la papelera.",
      aceptar: "Unir",
      hacer: async () => {
        const { error } = await unirLeads(lead.id, otro.id);
        if (!error) avisar("Quedó una sola ficha.");
        return error;
      },
    });

  const saludo = `Hola, ${lead.fullName.split(" ")[0]}. Le escribo de Voltac${lead.source === "Web" ? " por el mensaje que nos dejó en la página" : ""}.`;
  const whatsapp = enlaceWhatsApp(lead.phone, saludo);
  const correo = correoDe(lead);

  return (
    <div className="pnl-fondo fixed inset-0 z-50 flex items-center justify-center bg-secondary/80 p-4 backdrop-blur-sm">
      <div role="dialog" aria-modal="true" aria-labelledby={titulo} className="pnl-hoja pnl-hoja--alta flex h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-2xl">
        <div className="pnl-hoja-cab flex shrink-0 items-center justify-between gap-4 p-6">
          <div className="min-w-0">
            <h2 id={titulo} className="truncate text-2xl font-bold">{lead.fullName}</h2>
            <p className="mt-1 text-sm">
              {[lead.company, `#${lead.id}`, lead.source, `llegó el ${verDia(diaDe(lead.createdAt))}`].filter(Boolean).join(" · ")}
            </p>
          </div>
          <button type="button" data-cerrar aria-label="Cerrar" onClick={() => void cerrar()} className="rounded-full p-2">
            <X size={20} />
          </button>
        </div>

        <div className="pnl-ficha-lead flex flex-1 flex-col overflow-y-auto md:flex-row md:overflow-hidden">
          <div className="w-full space-y-7 bg-white p-6 md:w-3/5 md:overflow-y-auto">
            <section>
              <ol className="pnl-camino pnl-solo-ancho">
                {ETAPAS.filter((e) => e !== "Perdido" || etapa === "Perdido").map((e, i) => (
                  <li key={e} data-andado={i <= ETAPAS.indexOf(etapa) || undefined}>
                    <button type="button" aria-current={e === etapa ? "step" : undefined} disabled={ocupado === "etapa"} title={`Pasar a «${e}»`} onClick={() => void pasar(e)}>
                      {e}
                    </button>
                  </li>
                ))}
              </ol>
              <Campo rotulo="Etapa" className="md:hidden">
                <select value={etapa} disabled={ocupado === "etapa"} onChange={(e) => void pasar(e.target.value)} className={CAMPO}>
                  {!ETAPAS.includes(etapa) && <option>{etapa}</option>}
                  {ETAPAS.map((e) => <option key={e}>{e}</option>)}
                </select>
              </Campo>

              <div className="pnl-sigue mt-5 rounded-xl p-5">
                <p className="text-base font-semibold text-foreground">
                  {etapa === "Ganado"
                    ? sinCotizar && cotiza
                      ? "Ganado. Falta su cotización para poder facturarle."
                      : "Ganado. Lo que sigue es facturar y cumplir."
                    : etapa === "Perdido"
                      ? `Se perdió${lead.lostReason ? `: ${lead.lostReason.toLowerCase()}` : ""}.`
                      : (sigue?.texto ?? "Elige en qué va para saber qué sigue.")}
                </p>
                {cerrado
                  ? lead.closedAt && <p className="mt-1 text-sm text-muted-foreground">Se cerró el {verDia(diaDe(lead.closedAt))}.</p>
                  : (
                    <p className={cn("mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm", alerta?.urge ? "font-semibold text-orange-700" : "text-muted-foreground")}>
                      <span className="flex items-center gap-1.5"><CalendarClock size={15} /> {alerta?.texto ?? "Sin fecha de seguimiento"}</span>
                      <button type="button" onClick={() => void ponerFecha()} className="py-1 font-medium text-primary underline underline-offset-4">
                        {lead.followUpDate ? "Cambiar fecha" : "Poner fecha"}
                      </button>
                    </p>
                  )}
                <div className="pnl-botonera mt-4 flex flex-wrap gap-2">
                  {cotiza && (sigue?.cotiza || etapa === "Ganado") && sinCotizar && (
                    <button type="button" disabled={!!ocupado} onClick={() => void cotizar()} className={LLENO}>
                      {ocupado === "cotizar" ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />} Crear cotización
                    </button>
                  )}
                  {solar && etapa === "Ganado" && <Link href={`/admin/gestion?nuevo=1&lead=${lead.id}`} className={LLENO}><HardHat size={16} /> Crear el proyecto</Link>}
                  {solar && !cerrado && <Link href={`/admin/dimensionamiento?lead=${lead.id}`} className={LINEA}><SunMedium size={16} /> Dimensionar</Link>}
                  {sigue?.pasos.map(([a, texto], i) => (
                    <button key={a} type="button" disabled={!!ocupado} onClick={() => void pasar(a)} className={i === 0 && !(sigue.cotiza && cotiza && sinCotizar) ? LLENO : LINEA}>{texto}</button>
                  ))}
                  {sigue?.cotiza && etapa !== "Negociación" && !cotiza && (
                    <button type="button" disabled={!!ocupado} onClick={() => void pasar("Cotización Enviada")} className={LINEA}>Ya se le cotizó</button>
                  )}
                  {cerrado ? (
                    <button type="button" disabled={!!ocupado} onClick={() => void pasar("Contactado")} className={LINEA}>Volver a abrirlo</button>
                  ) : (
                    <button type="button" disabled={!!ocupado} onClick={() => void pasar("Perdido")} className={cn(LINEA, "text-destructive")}>Se perdió</button>
                  )}
                </div>
              </div>
            </section>

            <div className="pnl-botonera flex flex-wrap gap-2">
              {whatsapp && <a href={whatsapp} target="_blank" rel="noreferrer" className={LINEA}><MessageCircle size={16} /> WhatsApp</a>}
              {lead.phone && <a href={`tel:${lead.phone.replace(/[^\d+]/g, "")}`} className={LINEA}><Phone size={16} /> Llamar</a>}
              {correo && <a href={`mailto:${correo}?subject=${encodeURIComponent("Su mensaje a Voltac")}&body=${encodeURIComponent(`${saludo}\n\n`)}`} className={LINEA}><Mail size={16} /> Correo</a>}
            </div>

            {repetidos.length > 0 && (
              <section className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-foreground">
                <p className="font-semibold">{repetidos.length === 1 ? "Esta persona tiene otra ficha" : `Esta persona tiene otras ${repetidos.length} fichas`}</p>
                <ul className="mt-2 space-y-1.5">
                  {repetidos.map((l) => (
                    <li key={l.id} className="flex flex-wrap items-center gap-x-4 gap-y-1">
                      <span>#{l.id}, del {verDia(diaDe(l.createdAt))}, en «{etapaDe(l.stage)}»</span>
                      <button type="button" onClick={() => alAbrir(l.id)} className="font-semibold text-primary underline underline-offset-4">Ver</button>
                      <button type="button" onClick={() => void unir(l)} className="font-semibold text-primary underline underline-offset-4">Unir con esta</button>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section>
              <div className="mb-3 flex items-center justify-between gap-3">
                <h3 className="text-lg font-bold text-foreground">Datos</h3>
                {!editando && (
                  <button type="button" onClick={() => setEditando(true)} className="inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-primary hover:bg-secondary/5">
                    <Pencil size={15} /> Editar
                  </button>
                )}
              </div>
              {editando ? <Editar lead={lead} tipos={tipos} solar={solar} personas={personas} alTerminar={() => setEditando(false)} /> : <Datos lead={lead} solar={solar} />}
            </section>

            {(lead.requirement || lead.message || lead.filePath) && (
              <section>
                <h3 className="mb-2 text-lg font-bold text-foreground">Lo que pidió</h3>
                {[lead.requirement, lead.message].filter(Boolean).map((t) => <p key={t} className="max-w-prose whitespace-pre-line break-words text-base text-foreground">{t}</p>)}
                {lead.filePath && (
                  <a href={lead.filePath} target="_blank" rel="noopener noreferrer" className={cn(LINEA, "mt-3")}><FileText size={16} /> Abrir el archivo que envió</a>
                )}
              </section>
            )}

            {cotiza && lead.cotizaciones.length > 0 && (
              <section>
                <h3 className="mb-2 text-lg font-bold text-foreground">Cotizaciones</h3>
                <ul className="divide-y divide-border rounded-xl border border-border">
                  {lead.cotizaciones.map((q) => (
                    <li key={q.id}>
                      <Link href={`/admin/accounting/cotizaciones?cotizacion=${q.id}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3 text-sm hover:bg-secondary/5">
                        <span className="font-mono text-xs font-bold text-primary">{q.number}</span>
                        <span className={cn("whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium", COLOR_ESTADO[q.status])}>{q.status}</span>
                        <span className="ml-auto font-semibold tabular-nums">{dinero(q.total, q.currency)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {whatsappActivo && <WhatsAppContacto lead={lead} />}
          </div>

          <div className="flex w-full flex-col md:w-2/5">
            <h3 className="px-6 pb-2 pt-6 text-lg font-bold text-foreground">Historial</h3>
            <form onSubmit={guardarNota} className="flex items-end gap-2 px-6 pb-4">
              <textarea rows={2} aria-label="Nota nueva" value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Qué hablaron, qué quedó pendiente…" className={cn(CAMPO, "bg-white")} />
              <button type="submit" aria-label="Guardar nota" disabled={ocupado === "nota" || !nota.trim()} className={cn(LLENO, "min-h-12 min-w-12 px-0")}>
                {ocupado === "nota" ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
              </button>
            </form>
            <ul className="flex-1 space-y-3 px-6 pb-6 md:overflow-y-auto">
              {lead.notes.length === 0 && <li className="text-sm text-muted-foreground">Todavía no hay nada anotado.</li>}
              {lead.notes.map((n) => (
                <li key={n.id} className={cn("rounded-lg p-4", !n.isSystem && "pnl-nota-suya")}>
                  <p className={cn("whitespace-pre-line break-words text-sm", n.isSystem ? "text-muted-foreground" : "font-medium text-foreground")}>{n.content}</p>
                  <p className="mt-1.5 text-xs text-muted-foreground">{n.author} · {verInstante(n.createdAt)}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

function Datos({ lead, solar }: { lead: Lead; solar: boolean }) {
  const filas: [string, React.ReactNode][] = [
    ["Teléfono", lead.phone],
    ["Correo", correoDe(lead)],
    ["Empresa", lead.company],
    ["Qué necesita", lead.projectType],
    ...(solar
      ? ([
          ["Consumo al mes", lead.consumption ? `${lead.consumption.toLocaleString("es-CO")} kWh` : ""],
          ["Dónde se instala", verSolar("installType", lead.installType)],
          ["Qué busca", verSolar("objective", lead.objective)],
          ["Acometida", verSolar("gridType", lead.gridType)],
          ["Municipio", lead.location],
          ["Dirección", lead.address],
          ["Cómo cotizó en la página", verSolar("modality", lead.modality)],
        ] as [string, React.ReactNode][])
      : ([["Presupuesto", budgetLabel(lead.budget)]] as [string, React.ReactNode][])),
    ["Prioridad", lead.priority],
    ["Responsable", lead.assignedTo],
    ["Estado", lead.status],
  ];
  return (
    <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
      {filas.map(([rotulo, valor]) => (
        <div key={rotulo} className="min-w-0">
          <dt className="text-sm text-muted-foreground">{rotulo}</dt>
          <dd className={cn("break-words text-base", valor ? "font-semibold text-foreground" : "text-muted-foreground")}>{valor || "Sin dato"}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Los valores viejos que ya no están en una lista se conservan: elegir otro es decisión de quien edita. */
const con = (lista: string[], valor: string) => (valor && !lista.includes(valor) ? [valor, ...lista] : lista);

function Editar({ lead, tipos, solar, personas, alTerminar }: { lead: Lead; tipos: string[]; solar: boolean; personas: string[]; alTerminar: () => void }) {
  const [f, setF] = React.useState({
    fullName: lead.fullName,
    company: lead.company ?? "",
    phone: lead.phone ?? "",
    email: correoDe(lead),
    projectType: lead.projectType ?? "",
    budget: lead.budget ?? "",
    priority: lead.priority || "Media",
    assignedTo: lead.assignedTo ?? "",
    status: lead.status,
    consumption: String(lead.consumption ?? ""),
    installType: lead.installType ?? "",
    objective: lead.objective ?? "",
    gridType: lead.gridType ?? "",
    location: lead.location ?? "",
    address: lead.address ?? "",
  });
  const [guardando, setGuardando] = React.useState(false);
  const [error, setError] = React.useState("");
  const pon = (campo: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setF({ ...f, [campo]: e.target.value });
    setError("");
  };

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    const r = await guardarLead(lead.id, f).catch(() => ({ error: "No hay conexión. Revisa el internet e intenta de nuevo." }));
    setGuardando(false);
    if (r.error) return setError(r.error);
    avisar("Datos guardados.");
    alTerminar();
  };

  return (
    <form onSubmit={guardar} className="grid gap-4 sm:grid-cols-2">
      <Campo rotulo="Nombre"><input required value={f.fullName} onChange={pon("fullName")} className={CAMPO} /></Campo>
      <Campo rotulo="Empresa"><input value={f.company} onChange={pon("company")} className={CAMPO} /></Campo>
      <Campo rotulo="Teléfono"><input type="tel" value={f.phone} onChange={pon("phone")} className={CAMPO} /></Campo>
      <Campo rotulo="Correo"><input type="email" value={f.email} onChange={pon("email")} className={CAMPO} /></Campo>
      <Campo rotulo="Qué necesita">
        <select value={f.projectType} onChange={pon("projectType")} className={CAMPO}>
          <option value="">Sin clasificar</option>
          {con(tipos, f.projectType).map((t) => <option key={t}>{t}</option>)}
        </select>
      </Campo>
      {solar ? (
        <>
          <Campo rotulo="Consumo al mes (kWh)"><input inputMode="decimal" value={f.consumption} onChange={pon("consumption")} className={CAMPO} /></Campo>
          {([["installType", "Dónde se instala"], ["objective", "Qué busca"], ["gridType", "Acometida"]] as const).map(([campo, rotulo]) => (
            <Campo key={campo} rotulo={rotulo}>
              <select value={f[campo]} onChange={pon(campo)} className={CAMPO}>
                <option value="">Sin dato</option>
                {con(Object.keys(SOLAR[campo]), f[campo]).map((v) => <option key={v} value={v}>{verSolar(campo, v)}</option>)}
              </select>
            </Campo>
          ))}
          <Campo rotulo="Municipio"><input value={f.location} onChange={pon("location")} className={CAMPO} /></Campo>
          <Campo rotulo="Dirección"><input value={f.address} onChange={pon("address")} className={CAMPO} /></Campo>
        </>
      ) : (
        <Campo rotulo="Presupuesto">
          <select value={f.budget} onChange={pon("budget")} className={CAMPO}>
            <option value="">Sin dato</option>
            {con(BUDGET_RANGES.map((b) => b.value), f.budget).map((b) => <option key={b} value={b}>{budgetLabel(b)}</option>)}
          </select>
        </Campo>
      )}
      <Campo rotulo="Prioridad">
        <select value={f.priority} onChange={pon("priority")} className={CAMPO}>{con(PRIORIDADES, f.priority).map((p) => <option key={p}>{p}</option>)}</select>
      </Campo>
      <Campo rotulo="Responsable">
        <select value={f.assignedTo} onChange={pon("assignedTo")} className={CAMPO}>
          <option value="">Sin asignar</option>
          {con(personas, f.assignedTo).map((p) => <option key={p}>{p}</option>)}
        </select>
      </Campo>
      <Campo rotulo="Estado">
        <select value={f.status} onChange={pon("status")} className={CAMPO}>{con(ESTADOS, f.status).map((s) => <option key={s}>{s}</option>)}</select>
      </Campo>
      {error && <div className="sm:col-span-2"><Fallo texto={error} /></div>}
      <div className="flex gap-2 sm:col-span-2">
        <button type="submit" disabled={guardando} className={LLENO}>{guardando && <Loader2 size={16} className="animate-spin" />} Guardar datos</button>
        <button type="button" onClick={alTerminar} className={LINEA}>Cancelar</button>
      </div>
    </form>
  );
}
