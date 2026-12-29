"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, Bell, Calendar, ChevronLeft, ChevronRight, CreditCard, FileSignature, HandCoins, Plus, Repeat, Users } from "lucide-react";
import { mensajeDe } from "../../../dialogos";
import { hoy, sumarDias, verDia } from "../../../fechas";
import { cn } from "../../../utils";
import { caeEn, dinero } from "../../comun";
import { pedir } from "../../../pedir";
import { DIAS, Mes, diasDelMes, lunesDe, mesDe } from "../../../mes";
import { Fallo } from "../../../piezas";
import { EventoModal, type Evento } from "./components/EventoModal";

const TIPOS: Record<string, { nombre: string; color: string; borde: string; icono: React.ReactNode }> = {
  Cobro: { nombre: "Por cobrar", color: "text-green-700", borde: "border-l-green-500", icono: <HandCoins size={16} /> },
  Pago: { nombre: "Por pagar", color: "text-orange-700", borde: "border-l-orange-500", icono: <CreditCard size={16} /> },
  Cotización: { nombre: "Cotizaciones", color: "text-blue-700", borde: "border-l-blue-500", icono: <FileSignature size={16} /> },
  Tributario: { nombre: "Impuestos", color: "text-red-700", borde: "border-l-red-500", icono: <AlertTriangle size={16} /> },
  Reunión: { nombre: "Reuniones", color: "text-purple-700", borde: "border-l-purple-500", icono: <Users size={16} /> },
  Recordatorio: { nombre: "Recordatorios", color: "text-amber-700", borde: "border-l-amber-500", icono: <Bell size={16} /> },
  general: { nombre: "Otros", color: "text-gray-600", borde: "border-l-gray-400", icono: <Calendar size={16} /> },
};
const tipoDe = (e: Evento) => TIPOS[e.type] ?? TIPOS.general;

/** «21 – 27 dic 2026», y con los dos meses o los dos años cuando la semana los cruza. */
function rotuloSemana(desde: string, hasta: string): string {
  if (desde.slice(0, 4) !== hasta.slice(0, 4)) return `${verDia(desde)} – ${verDia(hasta)}`;
  const inicio = verDia(desde).split(" ");
  return `${inicio.slice(0, desde.slice(5, 7) === hasta.slice(5, 7) ? 1 : 2).join(" ")} – ${verDia(hasta)}`;
}

export default function CalendarioPage() {
  const [vista, setVista] = React.useState<"semana" | "mes">("semana");
  const [ancla, setAncla] = React.useState(hoy);
  const [elegido, setElegido] = React.useState<string | null>(hoy);
  const [filtro, setFiltro] = React.useState("");
  const [eventos, setEventos] = React.useState<Evento[] | null>(null);
  const [fallo, setFallo] = React.useState("");
  const [abrir, setAbrir] = React.useState<{ evento?: Evento } | null>(null);
  const hoyMismo = hoy();

  const cargar = React.useCallback(async () => {
    setFallo("");
    try {
      setEventos(await pedir<Evento[]>("/api/accounting/calendar"));
    } catch (e) {
      setFallo(mensajeDe(e));
    }
  }, []);
  React.useEffect(() => void cargar(), [cargar]);

  const dias = vista === "mes" ? diasDelMes(ancla) : Array.from({ length: 7 }, (_, i) => sumarDias(lunesDe(ancla), i));
  const delDia = (dia: string) =>
    (eventos ?? [])
      .filter((e) => caeEn(e, dia) && (!filtro || (TIPOS[e.type] ? e.type : "general") === filtro))
      .sort((a, b) => (a.time || "99").localeCompare(b.time || "99"));

  const mover = (n: number) => {
    const nuevo = vista === "semana" ? sumarDias(ancla, 7 * n) : mesDe(ancla, n);
    setAncla(nuevo);
    setElegido(null);
  };
  const visibles = (elegido ? [elegido] : dias.filter((d) => vista === "semana" || d.slice(0, 7) === ancla.slice(0, 7)))
    .map((dia) => ({ dia, suyos: delDia(dia) }))
    .filter((d) => d.suyos.length > 0);

  const numero = (dia: string) => (
    <span className={cn("grid place-items-center text-sm font-bold", dia === hoyMismo ? "h-6 w-6 rounded-full bg-primary text-xs text-white" : "text-foreground")}>{Number(dia.slice(8))}</span>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-1">
          <button type="button" aria-label={vista === "semana" ? "Semana anterior" : "Mes anterior"} onClick={() => mover(-1)} className="grid h-11 w-9 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-secondary/10"><ChevronLeft size={20} /></button>
          <button type="button" aria-label={vista === "semana" ? "Semana siguiente" : "Mes siguiente"} onClick={() => mover(1)} className="grid h-11 w-9 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-secondary/10"><ChevronRight size={20} /></button>
          <span className="ml-1 text-base font-semibold text-foreground first-letter:uppercase">
            {vista === "semana" ? rotuloSemana(dias[0], dias[6]) : verDia(ancla, { month: "long", year: "numeric" })}
          </span>
        </div>
        <button type="button" aria-label="Nuevo evento" onClick={() => setAbrir({})} className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-medium text-white transition-colors hover:bg-primary/90">
          <Plus size={16} /> Nuevo <span className="hidden sm:inline">evento</span>
        </button>
      </div>

      <div className="flex items-center gap-3">
        <div className="pnl-segmentos flex flex-1 gap-2 sm:flex-none">
          {(["semana", "mes"] as const).map((v) => (
            <button key={v} type="button" aria-pressed={vista === v} onClick={() => setVista(v)} className={cn("rounded-lg border px-4 py-1.5 text-sm font-medium transition-colors", vista === v ? "border-secondary bg-secondary text-white" : "border-border text-muted-foreground hover:bg-secondary/5")}>
              {v === "semana" ? "Semana" : "Mes"}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => { setAncla(hoyMismo); setElegido(hoyMismo); }} className="min-h-10 rounded-lg border border-border px-4 text-sm font-medium text-foreground transition-colors hover:bg-secondary/5">
          Hoy
        </button>
      </div>

      {fallo && <Fallo texto={fallo} reintentar={() => void cargar()} />}

      <div className="overflow-hidden rounded-xl border border-border bg-background">
        {vista === "semana" ? (
          <div className="pnl-semana grid grid-cols-7 border-b border-border">
            {dias.map((dia, i) => {
              const suyos = delDia(dia);
              return (
                <button
                  key={dia}
                  type="button"
                  aria-pressed={dia === elegido}
                  aria-label={`${verDia(dia, { weekday: "long", day: "numeric", month: "long" })}: ${suyos.length} ${suyos.length === 1 ? "evento" : "eventos"}`}
                  data-hoy={dia === hoyMismo || undefined}
                  onClick={() => setElegido(dia === elegido ? null : dia)}
                  className="border-r border-border p-3 text-left align-top transition-colors last:border-0 hover:bg-secondary/5"
                >
                  <div className="mb-2 flex items-center gap-1.5">
                    <span className="text-xs font-medium text-muted-foreground">{DIAS[i]}</span>
                    {numero(dia)}
                  </div>
                  {suyos.length > 0 ? (
                    <div className="flex items-center gap-1">
                      <span className="text-xs text-muted-foreground">{suyos.length === 1 ? "Evento" : "Eventos"}</span>
                      <span className="text-xs font-bold text-foreground">{suyos.length}</span>
                    </div>
                  ) : (
                    <span className="text-xs text-muted-foreground">Libre</span>
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <Mes ancla={ancla} elegido={elegido} alElegir={(dia) => setElegido(dia === elegido ? null : dia)} nombre={["evento", "eventos"]} hay={(dia) => delDia(dia).map((e) => ({ id: e.id, texto: e.title, clase: tipoDe(e).color }))} />
        )}

        <div className="pnl-filtros flex overflow-x-auto border-b border-border">
          {[["", "Todos"], ...Object.entries(TIPOS).map(([id, t]) => [id, t.nombre])].map(([id, nombre]) => (
            <button key={id} type="button" aria-pressed={filtro === id} onClick={() => setFiltro(id)} className={cn("whitespace-nowrap border-b-2 px-4 py-2.5 text-xs font-semibold transition-colors", filtro === id ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground")}>
              {nombre}
            </button>
          ))}
        </div>

        <div className="pnl-corrido max-h-[560px] overflow-y-auto">
          {!eventos ? (
            <p className="py-12 text-center text-sm text-muted-foreground">{fallo ? "—" : "Cargando…"}</p>
          ) : (
            visibles.length === 0 && (
              <p className="py-12 text-center text-sm text-muted-foreground">
                {elegido ? "No hay nada este día." : `No hay nada ${vista === "semana" ? "esta semana" : "este mes"}.`}
              </p>
            )
          )}
          {visibles.map(({ dia, suyos }) => (
            <section key={dia}>
              <h3 className="border-b border-border bg-secondary/5 px-4 py-2 text-sm font-semibold text-foreground first-letter:uppercase">
                {verDia(dia, { weekday: "long", day: "numeric", month: "long" })}
              </h3>
              {suyos.map((e) => {
                const t = tipoDe(e);
                const vencido = e.virtual && dia < hoyMismo;
                const clase = cn("flex w-full items-center gap-3 border-b border-l-4 border-border px-4 py-3 text-left transition-colors hover:bg-secondary/5", t.borde);
                const contenido = (
                  <>
                    <span className={cn("shrink-0", t.color)}>{t.icono}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-foreground">{e.title}</span>
                      <span className="block text-xs text-muted-foreground">
                        {[e.time, e.tercero, e.description, e.priority === "Alta" && "Prioridad alta"].filter(Boolean).join(" · ") || t.nombre}
                      </span>
                      {vencido && <span className="text-xs font-semibold text-orange-700">Se pasó la fecha</span>}
                    </span>
                    {e.valor !== undefined && <span className="shrink-0 text-sm font-semibold tabular-nums text-foreground">{dinero(e.valor, e.currency)}</span>}
                    {e.recurrence && e.recurrence !== "none" && <Repeat size={14} aria-label="Se repite" className="shrink-0 text-muted-foreground" />}
                  </>
                );
                return e.href ? (
                  <Link key={e.id} href={e.href} className={clase}>{contenido}</Link>
                ) : (
                  <button key={e.id} type="button" onClick={() => setAbrir({ evento: e })} className={clase}>{contenido}</button>
                );
              })}
            </section>
          ))}
        </div>
      </div>

      {abrir && <EventoModal evento={abrir.evento} dia={elegido ?? hoyMismo} alCerrar={() => setAbrir(null)} alGuardar={() => void cargar()} />}
    </div>
  );
}
