"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { dinero } from "@voltac/core/accounting/comun";
import { diasHasta, verDia } from "@voltac/core/fechas";
import { Buscador, contiene } from "@voltac/core/piezas";
import { cuantos } from "@voltac/core/texto";
import type { EmpresaEnLista } from "@voltac/core/gestion/clientes";
import { tonoDe } from "@voltac/core/gestion/comun";
import { cn } from "@voltac/core/utils";
import { FormularioEmpresa } from "./FormulariosEmpresa";
import "@voltac/core/panel/gestion.css";

export const siglas = (nombre: string) => nombre.split(/\s+/).filter((p) => /^[\p{L}\d]/u.test(p)).slice(0, 2).map((p) => p[0].toUpperCase()).join("") || "?";

export function Empresas({ empresas }: { empresas: EmpresaEnLista[] }) {
  const router = useRouter();
  const [busca, setBusca] = React.useState("");
  const [archivadas, setArchivadas] = React.useState(false);
  const [nueva, setNueva] = React.useState(false);
  const visibles = empresas.filter((e) => !!e.archivada === archivadas && contiene(busca, e.nombre, e.sector, e.ciudad, e.nit, ...e.dominios));
  const hayArchivadas = empresas.some((e) => e.archivada);

  return (
    <div className="space-y-6">
      <div className="pnl-cartel flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-secondary">Clientes</h1>
          <p className="text-secondary/60">Una ficha por empresa: su gente, sus correos, sus proyectos y sus cuentas.</p>
        </div>
        <button type="button" onClick={() => setNueva(true)} className="inline-flex h-11 shrink-0 items-center gap-2 rounded-lg bg-primary px-6 text-sm font-semibold text-white">
          <Plus size={18} /> Nueva empresa
        </button>
      </div>

      <div className="pnl-filtrar flex flex-col gap-3 md:flex-row md:items-center">
        <Buscador valor={busca} alCambiar={setBusca} pista="Buscar por nombre, sector, ciudad o NIT" />
        {(hayArchivadas || archivadas) && (
          <div className="pnl-segmentos flex w-fit overflow-hidden rounded-lg border border-border">
            {[false, true].map((a) => (
              <button key={String(a)} type="button" aria-pressed={archivadas === a} onClick={() => setArchivadas(a)} className={cn("px-4 py-2 text-sm font-medium", archivadas === a ? "bg-secondary text-white" : "text-muted-foreground")}>{a ? "Archivadas" : "Activas"}</button>
            ))}
          </div>
        )}
      </div>

      {visibles.length === 0 ? (
        <p className="rounded-xl border-2 border-dashed border-border px-6 py-16 text-center text-muted-foreground">{empresas.length ? "Ninguna coincide." : "Todavía no hay empresas. Crea la primera, o pásala desde un lead."}</p>
      ) : (
        <ul className="ges-empresas">
          {visibles.map((e) => {
            const { fondo, tinta } = tonoDe(e.tono);
            const datos = [e.proyectos && cuantos(e.proyectos, "proyecto", "proyectos"), e.tickets && cuantos(e.tickets, "ticket abierto", "tickets abiertos"), e.leads && cuantos(e.leads, "lead abierto", "leads abiertos"), e.personas && cuantos(e.personas, "persona", "personas")].filter(Boolean);
            const tarde = e.siguiente_en && diasHasta(e.siguiente_en) < 0;
            return (
              <li key={e.id}>
                <Link href={`/admin/clientes/${e.id}`}>
                  <span className="ges-empresas__cab" style={{ background: fondo, color: tinta }}>
                    <i aria-hidden="true">{siglas(e.nombre)}</i>
                    <b>{e.nombre}</b>
                    <small>{[e.sector, e.ciudad].filter(Boolean).join(", ") || "Sin sector"}</small>
                  </span>
                  <span className="ges-empresas__cuerpo">
                    <span>{datos.length ? datos.join(" · ") : "Sin proyectos todavía"}</span>
                    {e.saldos.map((s) => <strong key={s.currency}>Debe {dinero(s.saldo, s.currency)}</strong>)}
                    {(e.siguiente || e.siguiente_en) && (
                      <em className={tarde ? "text-red-700" : undefined}>
                        {e.siguiente || "Retomar"}
                        {e.siguiente_en && `, ${verDia(e.siguiente_en, { day: "numeric", month: "long" })}`}
                      </em>
                    )}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {nueva && <FormularioEmpresa alCerrar={() => setNueva(false)} alGuardar={(id) => router.push(`/admin/clientes/${id}`)} />}
    </div>
  );
}
