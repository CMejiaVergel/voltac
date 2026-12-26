import Link from "next/link";
import { headers } from "next/headers";
import { ExternalLink } from "lucide-react";
import { verDia } from "../fechas";
import { Barras, Cifras } from "../piezas";
import { cn } from "../utils";
import { currentVertical } from "../vertical";
import { AnalyticsTable } from "./AnalyticsTable";
import { PorDia } from "./PorDia";
import { analitica } from "./queries";
import { PERIODOS } from "./types";

const COLOR = "#0a57f5";
const miles = (n: number) => n.toLocaleString("es-CO");
const cien = (n: number) => `${Math.round(n * 100)}%`;
const rato = (s: number) => (s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60 ? `${s % 60} s` : ""}`.trim());

/** «12% más que en los 30 días anteriores» */
function frente(ahora: number, antes: number, dias: number): string {
  if (!antes) return ahora ? `En los ${dias} días anteriores no hubo` : "";
  const cambio = Math.round((ahora / antes - 1) * 100);
  return cambio === 0 ? `Igual que en los ${dias} días anteriores` : `${Math.abs(cambio)}% ${cambio > 0 ? "más" : "menos"} que en los ${dias} días anteriores`;
}

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<{ dias?: string }> }) {
  const pedidos = Number((await searchParams).dias);
  const dias = PERIODOS.find((p) => p === pedidos) ?? 30;
  const sitio = ((await headers()).get("host") ?? "").replace(/^www\.|:\d+$/g, "");
  const { ahora, antes, porDia, paginas, origenes, eventos, desde, hasta } = await analitica(dias, sitio);

  return (
    <div className="space-y-6">
      <div className="pnl-cartel flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-secondary">Analítica</h1>
          <p className="mt-1 text-secondary/60">Quién entra a la página, del {verDia(desde, { day: "numeric", month: "long" })} al {verDia(hasta, { day: "numeric", month: "long" })}.</p>
        </div>
        {/* Solo la página de Energy tiene puesto Google Analytics. */}
        {currentVertical() === "energy" && (
          <a href="https://analytics.google.com" target="_blank" rel="noopener noreferrer" className="inline-flex w-fit items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white">
            <ExternalLink size={16} /> Abrir Google Analytics
          </a>
        )}
      </div>

      <nav aria-label="Periodo" className="pnl-segmentos flex w-fit overflow-hidden rounded-lg border border-border">
        {PERIODOS.map((p) => (
          <Link key={p} href={`?dias=${p}`} scroll={false} aria-current={p === dias ? "true" : undefined} className={cn("px-4 py-2 text-sm font-medium transition-colors", p === dias ? "bg-secondary text-white" : "text-muted-foreground hover:bg-secondary/5")}>
            {p} días
          </Link>
        ))}
      </nav>

      <Cifras
        datos={[
          { rotulo: "Personas", valor: miles(ahora.visitantes), nota: frente(ahora.visitantes, antes.visitantes, dias) },
          { rotulo: "Páginas vistas", valor: miles(ahora.vistas), nota: frente(ahora.vistas, antes.vistas, dias) },
          { rotulo: "Tiempo en cada página", valor: rato(ahora.segundos), nota: ahora.vistas > 0 && `${cien(ahora.desdeCelular)} entra desde el celular` },
          { rotulo: "Dejaron sus datos", valor: miles(ahora.contactos), nota: ahora.visitantes > 0 && ahora.contactos > 0 ? `${((ahora.contactos / ahora.visitantes) * 100).toLocaleString("es-CO", { maximumFractionDigits: 1 })}% de quienes entraron` : frente(ahora.contactos, antes.contactos, dias) },
        ]}
      />

      <section className="min-w-0 rounded-xl border border-border bg-background p-5 shadow-sm">
        <h2 className="mb-3 font-semibold text-foreground">Personas por día</h2>
        <PorDia dias={porDia} color={COLOR} />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-border bg-background p-5 shadow-sm">
          <h2 className="mb-3 font-semibold text-foreground">Lo más visto</h2>
          <Barras filas={paginas.map((p) => ({ nombre: p.path === "/" ? "Portada" : p.path, valor: p.vistas, texto: miles(p.vistas) }))} total={ahora.vistas} color={COLOR} vacio="Nadie ha entrado en estos días." />
        </section>
        <section className="rounded-xl border border-border bg-background p-5 shadow-sm">
          <h2 className="mb-3 font-semibold text-foreground">De dónde llegan</h2>
          <Barras filas={origenes.map((o) => ({ nombre: o.nombre, valor: o.visitantes, texto: miles(o.visitantes) }))} total={ahora.visitantes} color={COLOR} vacio="Nadie ha entrado en estos días." />
          {origenes.some((o) => o.nombre === "Directo") && <p className="mt-4 text-sm text-muted-foreground">«Directo» es quien escribió la dirección o tocó un enlace que no dice de dónde viene, como los de WhatsApp.</p>}
        </section>
      </div>

      <AnalyticsTable eventos={eventos} />
    </div>
  );
}
