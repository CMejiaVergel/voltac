import * as React from "react";
import Link from "next/link";
import { FileText, HardHat } from "lucide-react";
import { listarEstudios, listarLeads } from "../acciones";
import { Calculadora } from "./Calculadora";

/**
 * Módulo de Dimensionamiento.
 *
 * Vive en el núcleo por consistencia con el resto de módulos, pero en la
 * práctica es exclusivo de Voltac Energy: es lo único que se monta en
 * `apps/energy` y no en `apps/systems`. La separación real la hace el menú y
 * las reglas de acceso, no un condicional aquí.
 */
export default async function DimensionamientoPage({ searchParams }: { searchParams: Promise<{ lead?: string }> }) {
  const { lead } = await searchParams;
  const [leads, estudios] = await Promise.all([listarLeads(), listarEstudios(8)]);

  return (
    <div className="flex flex-col h-full space-y-6">
      <div className="pnl-cartel">
        <h1 className="text-3xl font-black text-secondary">Dimensionamiento</h1>
        <p className="text-secondary/60">Qué sistema necesita alguien, cuánto genera y en cuánto se paga. Usa los mismos cálculos que el asistente de WhatsApp, con precios de referencia del mercado.</p>
      </div>

      <Calculadora leads={leads} lead={Number(lead) || null} />

      {estudios.length > 0 && (
        <section className="bg-card border border-border rounded-xl p-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-lg text-secondary">Estudios recientes</h3>
              <p className="text-sm text-muted-foreground mt-0.5">
                Guardan el cálculo tal como se hizo. Si mañana cambia un precio, un estudio ya entregado sigue
                mostrando la cifra que se le dijo al cliente.
              </p>
            </div>
          </div>

          <div className="mt-4 divide-y divide-border">
            {estudios.map((e) => (
              <div key={e.id} className="py-2.5 flex flex-wrap items-center gap-3 text-sm">
                <FileText size={14} className="text-muted-foreground shrink-0" />
                <span className="font-semibold text-secondary">{e.titulo}</span>
                {e.leadNombre && (
                  <Link
                    href={`/admin/leads?id=${e.leadId}`}
                    className="text-primary hover:underline text-sm"
                  >
                    {e.leadNombre}
                  </Link>
                )}
                {e.calificacion && (
                  <span className="text-sm text-muted-foreground">
                    {e.calificacion.puntaje} pts · {e.calificacion.nivel}
                  </span>
                )}
                <span className="ml-auto text-sm text-muted-foreground shrink-0">
                  {new Date(e.creadoEn + "Z").toLocaleDateString("es-CO", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                  {e.creadoPor && ` · ${e.creadoPor}`}
                </span>
                <Link href={`/admin/gestion?nuevo=1&estudio=${e.id}`} className="inline-flex min-h-11 items-center gap-2 font-semibold text-primary"><HardHat size={16} /> Crear el proyecto</Link>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
