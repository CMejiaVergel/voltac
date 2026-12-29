"use client";

import { useMarca } from "@voltac/core/panel/marca";
import * as React from "react";
import Link from "next/link";
import { Mail, Pencil, Trash2 } from "lucide-react";
import { avisar, confirmar } from "@voltac/core/dialogos";
import { verDia, verInstante } from "@voltac/core/fechas";
import { CAMPO, Cargando, Ventana } from "@voltac/core/piezas";
import { CLASES_TICKET, ESTADOS_TICKET, type EstadoTicket, type NotaCorta, type Ticket } from "@voltac/core/gestion/comun";
import { anotarTicket, borrarTicket, leerTicket, ponerTicket } from "./acciones";
import { FormularioTicket } from "./FormularioTicket";

export function Bitacora({ notas, alAnotar, pista }: { notas: NotaCorta[]; alAnotar: (texto: string) => Promise<boolean>; pista: string }) {
  const [texto, setTexto] = React.useState("");
  const [ocupado, setOcupado] = React.useState(false);
  return (
    <div className="ges-bitacora">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!texto.trim() || ocupado) return;
          setOcupado(true);
          if (await alAnotar(texto)) setTexto("");
          setOcupado(false);
        }}
      >
        <textarea rows={2} aria-label={pista} placeholder={pista} value={texto} onChange={(e) => setTexto(e.target.value)} className={CAMPO} />
        <button type="submit" disabled={!texto.trim() || ocupado} className="rounded-lg bg-primary px-5 text-sm font-semibold text-white disabled:opacity-50">Anotar</button>
      </form>
      <ol>
        {notas.map((n) => (
          <li key={n.id} data-suya={n.automatica ? undefined : true}>
            <p>{n.texto}</p>
            <small>{n.autor}, {verInstante(n.creado_en, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</small>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function FichaTicket({ id, proyectos, empresas, alCerrar }: { id: number; proyectos: { id: number; nombre: string; empresa_id: number | null }[]; empresas: { id: number; nombre: string }[]; alCerrar: () => void }) {
  const marca = useMarca();
  const [datos, setDatos] = React.useState<{ ticket: Ticket; notas: NotaCorta[] } | null>(null);
  const [falta, setFalta] = React.useState(false);
  const [editar, setEditar] = React.useState(false);
  const cargar = React.useCallback(async () => {
    const d = await leerTicket(id).catch(() => null);
    if (d) setDatos(d);
    else setFalta(true);
  }, [id]);
  React.useEffect(() => void cargar(), [cargar]);
  const hacer = async (trabajo: Promise<{ error?: string }>, dicho: string) => {
    const { error } = await trabajo.catch(() => ({ error: "No hay conexión. Intenta de nuevo." }));
    avisar(error ?? dicho, error ? "mal" : "bien");
    if (!error) await cargar();
    return !error;
  };
  const t = datos?.ticket;
  if (editar && t) return <FormularioTicket ticket={t} proyectos={proyectos} empresas={empresas} alCerrar={() => setEditar(false)} alGuardar={() => void cargar()} />;
  return (
    <Ventana titulo={t?.titulo ?? `Ticket #${id}`} detalle={t && [`#${t.id}`, CLASES_TICKET[t.clase], t.empresa, t.proyecto].filter(Boolean).join(" · ")} ancho="max-w-2xl" alCerrar={alCerrar}>
      <div className="pnl-hoja-cuerpo space-y-5 p-6">
        {falta && <p>Este ticket ya no existe.</p>}
        {!t && !falta && <Cargando />}
        {t && (
          <>
            <ol className="pnl-camino">
              {Object.entries(ESTADOS_TICKET).map(([e, n], i) => (
                <li key={e} data-andado={i <= Object.keys(ESTADOS_TICKET).indexOf(t.estado) || undefined}>
                  <button type="button" aria-current={t.estado === e ? "step" : undefined} onClick={() => void hacer(ponerTicket(t.id, { estado: e as EstadoTicket }), `Pasó a «${n}».`)}>{n}</button>
                </li>
              ))}
            </ol>
            {t.detalle && <p className="whitespace-pre-line rounded-lg bg-secondary/5 p-4 [overflow-wrap:anywhere]">{t.detalle}</p>}
            <dl className="ges-datos">
              <dt>Prioridad</dt><dd>{t.prioridad}</dd>
              {t.limite && <><dt>Resolver antes de</dt><dd>{verDia(t.limite, { weekday: "long", day: "numeric", month: "long" })}</dd></>}
              {(t.reporta || t.correo) && <><dt>Lo reporta</dt><dd>{[t.reporta, t.correo].filter(Boolean).join(", ")}</dd></>}
              <dt>Llegó</dt><dd>{verInstante(t.creado_en)}</dd>
              {t.resuelto_en && <><dt>Se resolvió</dt><dd>{verInstante(t.resuelto_en)}</dd></>}
            </dl>
            <div className="cal-acciones ges-acciones">
              <button type="button" onClick={() => setEditar(true)}><Pencil size={18} /> Editar</button>
              {t.correo_ref ? <Link href={`/admin/bandeja?abrir=${encodeURIComponent(t.correo_ref)}`}><Mail size={18} /> Ver el correo</Link> : t.correo && <a href={marca === "energy" ? `mailto:${t.correo}?subject=${encodeURIComponent(`Ticket #${t.id}: ${t.titulo}`)}` : `/admin/bandeja?para=${encodeURIComponent(t.correo)}&asunto=${encodeURIComponent(`Ticket #${t.id}: ${t.titulo}`)}`}><Mail size={18} /> Escribirle</a>}
              <button
                type="button"
                className="text-destructive"
                onClick={async () => {
                  if (!(await confirmar({ titulo: `¿Borrar el ticket #${t.id}?`, texto: "Se borra con sus notas y no se puede recuperar. Si ya se atendió, déjalo como resuelto.", aceptar: "Borrar", peligro: true }))) return;
                  const { error } = await borrarTicket(t.id);
                  avisar(error ?? "Ticket borrado.", error ? "mal" : "bien");
                  if (!error) alCerrar();
                }}
              >
                <Trash2 size={18} /> Borrar
              </button>
            </div>
            <Bitacora notas={datos.notas} pista="Anota qué se hizo o qué se le dijo al cliente" alAnotar={(x) => hacer(anotarTicket(t.id, x), "Anotado.")} />
          </>
        )}
      </div>
    </Ventana>
  );
}
