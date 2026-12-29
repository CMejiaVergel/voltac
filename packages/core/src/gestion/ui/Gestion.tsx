"use client";

import * as React from "react";
import Link from "next/link";
import { FolderKanban, Plus, Ticket as Dibujo } from "lucide-react";
import { avisar } from "@voltac/core/dialogos";
import { diasHasta, verDia } from "@voltac/core/fechas";
import { Buscador, contiene } from "@voltac/core/piezas";
import type { ProyectoConAvance } from "@voltac/core/gestion/proyectos";
import { CLASES_TICKET, COLOR_ESTADO, COLOR_PRIORIDAD, ESTADOS_PROYECTO, ESTADOS_TICKET, TIPO, tiposDe, vivo, type EstadoTicket, type Ticket, type TipoProyecto } from "@voltac/core/gestion/comun";
import { cn } from "@voltac/core/utils";
import { ponerTicket } from "./acciones";
import { useMarca } from "@voltac/core/panel/marca";
import { FormularioProyecto } from "./FormularioProyecto";
import { FormularioTicket } from "./FormularioTicket";
import { FichaTicket } from "./FichaTicket";
import "@voltac/core/panel/gestion.css";

export type EmpresaCorta = { id: number; nombre: string };
const dia = { day: "numeric", month: "short" } as const;
const CHIP = "whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium";

export function Gestion({ proyectos, tickets, empresas, ver, ticket, nuevo, lead, estudio }: { proyectos: ProyectoConAvance[]; tickets: Ticket[]; empresas: EmpresaCorta[]; ver: "proyectos" | "tickets"; ticket: number | null; nuevo: boolean; lead?: number | null; estudio?: number | null }) {
  const [parte, setParte] = React.useState(ver);
  const [crear, setCrear] = React.useState(nuevo);
  const solar = useMarca() === "energy";
  const abiertos = tickets.filter((t) => t.estado !== "resuelto").length;

  return (
    <div className="space-y-6">
      <div className="pnl-cartel flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-secondary">Proyectos</h1>
          <p className="text-secondary/60">{solar ? "Las instalaciones en curso, de la visita técnica a la entrega, y la garantía de lo instalado." : "Lo que se está construyendo, los pilotos y el soporte de lo entregado."}</p>
        </div>
        <button type="button" onClick={() => setCrear(true)} className="inline-flex h-11 shrink-0 items-center gap-2 rounded-lg bg-primary px-6 text-sm font-semibold text-white">
          <Plus size={18} /> {parte === "tickets" ? "Nuevo ticket" : "Nuevo proyecto"}
        </button>
      </div>
      <div className="pnl-pestanas">
        <nav aria-label="Partes de Proyectos">
          <button type="button" aria-current={parte === "proyectos" ? "page" : undefined} onClick={() => setParte("proyectos")} className="flex items-center"><FolderKanban size={18} /> Proyectos</button>
          <button type="button" aria-current={parte === "tickets" ? "page" : undefined} onClick={() => setParte("tickets")} className="flex items-center"><Dibujo size={18} /> Tickets{abiertos > 0 && ` (${abiertos})`}</button>
        </nav>
      </div>

      {parte === "proyectos" ? <Proyectos proyectos={proyectos} /> : <Tickets tickets={tickets} proyectos={proyectos} empresas={empresas} abrir={ticket} />}

      {crear && parte === "proyectos" && <FormularioProyecto empresas={empresas} lead={lead} estudio={estudio} alCerrar={() => setCrear(false)} />}
      {crear && parte === "tickets" && <FormularioTicket empresas={empresas} proyectos={proyectos} alCerrar={() => setCrear(false)} />}
    </div>
  );
}

function Proyectos({ proyectos }: { proyectos: ProyectoConAvance[] }) {
  const marca = useMarca();
  const [tipo, setTipo] = React.useState<"" | TipoProyecto>("");
  const [cerrados, setCerrados] = React.useState(false);
  const visibles = proyectos.filter((p) => (!tipo || p.tipo === tipo) && (cerrados || vivo(p.estado)));
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <div className="pnl-segmentos flex overflow-hidden rounded-lg border border-border">
          {["" as const, ...tiposDe(marca)].map((t) => <button key={t} type="button" aria-pressed={tipo === t} onClick={() => setTipo(t)} className={cn("px-4 py-2 text-sm font-medium", tipo === t ? "bg-secondary text-white" : "text-muted-foreground")}>{t ? TIPO[t].nombre : "Todos"}</button>)}
        </div>
        <label className="flex min-h-11 items-center gap-2.5 text-sm font-medium"><input type="checkbox" checked={cerrados} onChange={(e) => setCerrados(e.target.checked)} className="h-4 w-4" /> Ver también los terminados</label>
      </div>
      {visibles.length === 0 ? (
        <div className="ges-vacio">
          <h2>{proyectos.length ? "No hay proyectos así." : "Crea el primer proyecto"}</h2>
          {!proyectos.length && <p>Al elegir la clase, nace con su cronograma y sus fechas quedan en el calendario. Después se corrige lo que haga falta.</p>}
        </div>
      ) : (
        <ul className="ges-proyectos">
          {visibles.map((p) => {
            const t = TIPO[p.tipo];
            const parte = p.tareas ? p.hechas / p.tareas : 0;
            return (
              <li key={p.id}>
                <Link href={`/admin/gestion/${p.id}`}>
                  <span className="ges-proyectos__cab" style={{ background: t.fondo, color: t.tinta }}>
                    <small>{[t.nombre, p.empresa].filter(Boolean).join(" · ")}</small>
                    <b>{p.nombre}</b>
                    <strong>{Math.round(parte * 100)}%</strong>
                    <i aria-hidden="true"><i style={{ width: `${parte * 100}%` }} /></i>
                  </span>
                  <span className="ges-proyectos__cuerpo">
                    <span className="flex flex-wrap items-center gap-2">
                      <i className={cn(CHIP, "not-italic", COLOR_ESTADO[p.estado])}>{ESTADOS_PROYECTO[p.estado]}</i>
                      {p.termina && <span>Hasta el {verDia(p.termina, { day: "numeric", month: "long", year: "numeric" })}</span>}
                    </span>
                    {p.proximo && <span>Sigue: <b>{p.proximo.titulo}</b>, {verDia(p.proximo.termina, dia)}</span>}
                    {(p.atrasadas > 0 || p.tickets > 0) && <em>{[p.atrasadas && `${p.atrasadas} ${p.atrasadas === 1 ? "tarea atrasada" : "tareas atrasadas"}`, p.tickets && `${p.tickets} ${p.tickets === 1 ? "ticket abierto" : "tickets abiertos"}`].filter(Boolean).join(" · ")}</em>}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

export function Tickets({ tickets, proyectos, empresas, abrir = null, enProyecto = false }: { tickets: Ticket[]; proyectos: { id: number; nombre: string; empresa_id: number | null }[]; empresas: EmpresaCorta[]; abrir?: number | null; enProyecto?: boolean }) {
  const [ficha, setFicha] = React.useState<number | null>(abrir);
  const [busca, setBusca] = React.useState("");
  const [estado, setEstado] = React.useState<"abiertos" | EstadoTicket>("abiertos");
  const visibles = tickets.filter((t) => (estado === "abiertos" ? t.estado !== "resuelto" : t.estado === estado) && contiene(busca, t.titulo, t.empresa, t.proyecto, t.reporta, `#${t.id}`));
  const cambiar = async (t: Ticket, a: string) => {
    const { error } = await ponerTicket(t.id, { estado: a as EstadoTicket });
    avisar(error ?? `#${t.id}: ${ESTADOS_TICKET[a as EstadoTicket].toLowerCase()}.`, error ? "mal" : "bien");
  };
  return (
    <>
      <div className="pnl-filtrar flex flex-col gap-3 md:flex-row md:items-center">
        <Buscador valor={busca} alCambiar={setBusca} pista="Buscar un ticket" />
        <select aria-label="Qué tickets" value={estado} onChange={(e) => setEstado(e.target.value as EstadoTicket)} className="rounded-lg border border-border bg-background px-3 py-2 text-sm">
          <option value="abiertos">Sin resolver</option>
          {Object.entries(ESTADOS_TICKET).map(([id, n]) => <option key={id} value={id}>{n}</option>)}
        </select>
      </div>
      <div className="pnl-marco overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
        <table className="pnl-tabla w-full text-left text-sm">
          <thead className="border-b border-border text-xs font-medium text-muted-foreground">
            <tr><th className="p-4">Ticket</th>{!enProyecto && <th className="p-4">De quién</th>}<th className="p-4">Prioridad</th><th className="p-4">Para cuándo</th><th className="p-4">Estado</th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {visibles.length === 0 && <tr><td colSpan={5} className="px-6 py-14 text-center text-muted-foreground">{tickets.length ? "Ninguno coincide." : "No hay tickets. Se crean aquí o desde un correo."}</td></tr>}
            {visibles.map((t) => {
              const tarde = t.limite && t.estado !== "resuelto" && diasHasta(t.limite) < 0;
              return (
                <tr key={t.id}>
                  <td data-rol="titulo" className="p-4"><button type="button" onClick={() => setFicha(t.id)} className="text-left font-semibold hover:underline">{t.titulo}<span className="block text-sm font-normal text-muted-foreground">#{t.id} · {CLASES_TICKET[t.clase]}{t.reporta && ` · ${t.reporta}`}</span></button></td>
                  {!enProyecto && <td data-t="De" className="p-4">{t.empresa ?? "Sin empresa"}{t.proyecto && <span className="block text-sm text-muted-foreground">{t.proyecto}</span>}</td>}
                  <td data-t="Prioridad" className="p-4"><span className={cn(CHIP, COLOR_PRIORIDAD[t.prioridad])}>{t.prioridad}</span></td>
                  <td data-t="Para" className={cn("p-4", tarde && "font-semibold text-red-700")}>{t.estado === "resuelto" ? "—" : t.limite ? `${verDia(t.limite, dia)}${tarde ? ", atrasado" : ""}` : "Sin fecha"}</td>
                  <td data-rol="ancho" className="p-4"><select aria-label={`Estado de ${t.titulo}`} value={t.estado} onChange={(e) => void cambiar(t, e.target.value)} className={cn("rounded-lg border px-2 py-1.5 text-sm font-semibold", COLOR_ESTADO[t.estado])}>{Object.entries(ESTADOS_TICKET).map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {ficha && <FichaTicket id={ficha} proyectos={proyectos} empresas={empresas} alCerrar={() => setFicha(null)} />}
    </>
  );
}
