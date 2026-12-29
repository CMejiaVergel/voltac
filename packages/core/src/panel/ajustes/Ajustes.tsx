"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Building2, ChevronRight, History, RefreshCcw, ShieldCheck, Trash2 } from "lucide-react";
import { avisar, confirmarConClave } from "@voltac/core/dialogos";
import { diaDe, verDia } from "@voltac/core/fechas";
import { etapaDe } from "@voltac/core/prospectos/etapas";
import { borrarLeads, restaurarLeads } from "@voltac/core/prospectos/ui/acciones";
import { verPapelera, type Archivado } from "./acciones";

const LUGARES = [
  { href: "/admin/accounting/configuracion", icono: Building2, titulo: "Datos de la empresa", texto: "Lo que sale en las cotizaciones y facturas: NIT, contacto, plazo de pago y categorías." },
  { href: "/admin/usuarios", icono: ShieldCheck, titulo: "Cuentas del panel", texto: "Quién entra, con qué rol y su contraseña." },
  { href: "/admin/usuarios?ver=actividad", icono: History, titulo: "Registro de actividad", texto: "Quién hizo qué y cuándo: entradas, facturas, borrados y cambios de cuentas." },
];

const TARJETA = "flex w-full items-start gap-4 rounded-2xl border border-border bg-white p-6 text-left shadow-sm transition-colors hover:border-primary";

export default function AjustesPage() {
  const [papelera, setPapelera] = React.useState<Archivado[] | null>(null);

  const abrir = () =>
    confirmarConClave({
      titulo: "Abrir la papelera",
      texto: "Guarda datos de personas, por eso pide tu contraseña.",
      aceptar: "Abrir",
      peligro: false,
      hacer: async (clave) => {
        const r = await verPapelera(clave);
        if ("error" in r) return r.error;
        setPapelera(r.leads);
      },
    });

  if (papelera) return <Papelera leads={papelera} alCambiar={setPapelera} alCerrar={() => setPapelera(null)} />;

  return (
    <div className="space-y-8">
      <div className="pnl-cartel">
        <h1 className="text-3xl font-black tracking-tight text-secondary">Ajustes</h1>
        <p className="text-secondary/60">Los datos de la empresa, quién entra al panel y lo que se ha borrado.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {LUGARES.map(({ href, icono: Icono, titulo, texto }) => (
          <Link key={href} href={href} className={TARJETA}>
            <Icono size={24} className="mt-0.5 shrink-0 text-primary" />
            <span className="flex-1">
              <span className="block text-lg font-bold text-secondary">{titulo}</span>
              <span className="mt-1 block text-sm text-muted-foreground">{texto}</span>
            </span>
            <ChevronRight size={20} className="mt-1 shrink-0 text-muted-foreground" />
          </Link>
        ))}
        <button type="button" onClick={() => void abrir()} className={TARJETA}>
          <Trash2 size={24} className="mt-0.5 shrink-0 text-primary" />
          <span className="flex-1">
            <span className="block text-lg font-bold text-secondary">Papelera</span>
            <span className="mt-1 block text-sm text-muted-foreground">Los leads que se quitaron. Desde ahí se recuperan o se borran del todo.</span>
          </span>
          <ChevronRight size={20} className="mt-1 shrink-0 text-muted-foreground" />
        </button>
      </div>
    </div>
  );
}

function Papelera({ leads, alCambiar, alCerrar }: { leads: Archivado[]; alCambiar: (l: Archivado[]) => void; alCerrar: () => void }) {
  const [marcados, setMarcados] = React.useState<number[]>([]);
  const [ocupada, setOcupada] = React.useState(false);
  const cuantos = marcados.length === 1 ? "1 lead" : `${marcados.length} leads`;
  const quitar = () => {
    alCambiar(leads.filter((l) => !marcados.includes(l.id)));
    setMarcados([]);
  };

  const recuperar = async () => {
    setOcupada(true);
    const { error } = await restaurarLeads(marcados);
    setOcupada(false);
    if (error) return avisar(error, "mal");
    avisar(marcados.length === 1 ? "Volvió a la lista de leads." : "Volvieron a la lista de leads.");
    quitar();
  };

  const borrar = () =>
    confirmarConClave({
      titulo: `¿Borrar ${cuantos} para siempre?`,
      texto: "Se borran sus datos, su historial y sus tareas. No se puede deshacer.",
      aceptar: "Borrar para siempre",
      hacer: async (clave) => {
        const { error } = await borrarLeads(marcados, clave);
        if (error) return error;
        avisar(marcados.length === 1 ? "Se borró." : "Se borraron.");
        quitar();
      },
    });

  return (
    <div className="space-y-6">
      <div className="pnl-cartel pnl-cartel--detalle">
        <button type="button" className="pnl-atras inline-flex items-center gap-2 text-sm font-semibold" onClick={alCerrar}><ArrowLeft size={18} /> Ajustes</button>
        <div>
          <h1 className="text-3xl font-black tracking-tight text-secondary">Papelera</h1>
          <p className="text-secondary/60">Los leads que se quitaron. Siguen aquí hasta que alguien los borre del todo.</p>
        </div>
      </div>

      <div className="pnl-marco overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
        {marcados.length > 0 && (
          <div className="pnl-seleccion flex items-center gap-3 px-6 py-3">
            <span className="mr-auto text-sm font-bold">{cuantos}</span>
            <button type="button" disabled={ocupada} onClick={() => void recuperar()} className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white disabled:opacity-60"><RefreshCcw size={15} /> Recuperar</button>
            <button type="button" disabled={ocupada} onClick={() => void borrar()} className="inline-flex h-9 items-center gap-2 rounded-lg bg-red-600 px-4 text-sm font-semibold text-white disabled:opacity-60"><Trash2 size={15} /> Borrar para siempre</button>
          </div>
        )}
        <table className="pnl-tabla w-full text-left text-sm">
          <thead className="border-b border-border text-xs font-medium text-muted-foreground">
            <tr>
              <th className="w-10 px-6 py-4 text-center">
                <input type="checkbox" aria-label="Elegir todos" className="h-4 w-4 cursor-pointer accent-primary" checked={leads.length > 0 && marcados.length === leads.length} onChange={(e) => setMarcados(e.target.checked ? leads.map((l) => l.id) : [])} />
              </th>
              <th className="px-6 py-4">Quién</th>
              <th className="px-6 py-4">Llegó</th>
              <th className="px-6 py-4">Etapa en que quedó</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {leads.length === 0 && <tr><td colSpan={4} className="px-6 py-16 text-center text-muted-foreground">La papelera está vacía.</td></tr>}
            {leads.map((l) => (
              <tr key={l.id}>
                <td data-rol="marcar" className="px-6 py-4 text-center">
                  <input type="checkbox" aria-label={`Elegir a ${l.fullName}`} className="h-4 w-4 cursor-pointer accent-primary" checked={marcados.includes(l.id)} onChange={(e) => setMarcados(e.target.checked ? [...marcados, l.id] : marcados.filter((x) => x !== l.id))} />
                </td>
                <td data-rol="titulo" className="px-6 py-4">
                  {l.fullName}
                  <span className="block text-sm font-normal text-muted-foreground">{l.company || l.phone || l.email}</span>
                </td>
                <td data-rol="clave" className="px-6 py-4">{verDia(diaDe(l.createdAt))}</td>
                <td data-rol="estado" className="px-6 py-4 text-muted-foreground">{etapaDe(l.stage)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
