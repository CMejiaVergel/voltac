"use client";

import * as React from "react";
import Link from "next/link";
import { Bell, CheckCheck, X } from "lucide-react";
import { pedir } from "@voltac/core/pedir";
import type { Aviso } from "@voltac/core/avisos/comun";
import type { Entrada } from "./menu";
import { colorDe } from "./secciones";

const CADA = 60_000;
const iconosDe = (menu: Entrada[]) => Object.fromEntries(menu.flatMap((e) => [[e.href, e.icono], ...(e.ramas ?? []).map((r) => [r.href, r.icono])])) as Record<string, React.ReactNode>;

/* La campana está dos veces —en la barra del computador y en la del celular— y solo se ve una:
   comparten la lista para no preguntar dos veces por lo mismo. */
let lista: Aviso[] = [];
let ultima = 0;
let enCamino: Promise<void> | null = null;
const oyentes = new Set<() => void>();
const poner = (nueva: Aviso[]) => {
  lista = nueva;
  for (const o of oyentes) o();
};
const traer = () =>
  (enCamino ??= pedir<Aviso[]>("/api/panel/avisos")
    .then((a) => {
      ultima = Date.now();
      poner(a);
    })
    // Sin conexión se queda con lo último que supo; el siguiente intento lo pone al día.
    .catch(() => {})
    .finally(() => void (enCamino = null)));

const VACIA: Aviso[] = [];
export const useAvisos = () =>
  React.useSyncExternalStore(
    (o) => {
      oyentes.add(o);
      return () => oyentes.delete(o);
    },
    () => lista,
    () => VACIA,
  );

export async function verAvisos(claves: string[]) {
  if (!claves.length) return;
  const son = new Set(claves);
  poner(lista.map((a) => (son.has(a.clave) ? { ...a, visto: true } : a)));
  await pedir("/api/panel/avisos", { metodo: "POST", datos: { claves } }).catch(() => {});
}

export function Campana({ menu, ruta }: { menu: Entrada[]; ruta: string }) {
  const iconos = React.useMemo(() => iconosDe(menu), [menu]);
  const avisos = useAvisos();
  const hoja = React.useRef<HTMLDialogElement>(null);
  const nuevos = avisos.filter((a) => !a.visto);

  React.useEffect(() => {
    if (Date.now() - ultima > 5_000) void traer();
    const t = setInterval(() => !document.hidden && Date.now() - ultima > CADA - 2_000 && void traer(), CADA);
    return () => clearInterval(t);
  }, [ruta]);
  React.useEffect(() => hoja.current?.close(), [ruta]);

  const fila = (a: Aviso) => {
    const { fondo, tinta } = colorDe(a.seccion);
    return (
      <Link
        key={a.clave}
        href={a.href}
        data-visto={a.visto || undefined}
        onClick={() => {
          void verAvisos([a.clave]);
          hoja.current?.close();
        }}
      >
        <span style={{ background: fondo, color: tinta }} aria-hidden="true">{iconos[a.seccion] ?? <Bell size={18} />}</span>
        <b>{a.titulo}</b>
        {!a.visto && <i title="Sin ver" />}
        {a.detalle && <small>{a.detalle}</small>}
      </Link>
    );
  };
  const vistos = avisos.filter((a) => a.visto);

  return (
    <>
      <button type="button" className="pnl-campana" aria-haspopup="dialog" aria-label={nuevos.length ? `Avisos: ${nuevos.length} sin ver` : "Avisos"} title="Avisos" onClick={() => { void traer(); hoja.current?.showModal(); }}>
        <Bell size={21} />
        {nuevos.length > 0 && <b aria-hidden="true">{nuevos.length > 99 ? "99+" : nuevos.length}</b>}
      </button>
      <dialog ref={hoja} className="pnl-hoja pnl-avisos" aria-label="Avisos" onClick={(e) => e.target === hoja.current && hoja.current?.close()}>
        <div className="pnl-hoja-cab flex items-center justify-between gap-4 p-5">
          <h2 className="text-xl font-bold">Avisos</h2>
          <button type="button" data-cerrar aria-label="Cerrar" onClick={() => hoja.current?.close()}><X size={20} /></button>
        </div>
        <div className="pnl-avisos__lista">
          {nuevos.length > 1 && (
            <button type="button" onClick={() => void verAvisos(nuevos.map((a) => a.clave))} className="mb-1 flex min-h-11 items-center gap-2 px-1.5 text-sm font-semibold text-primary">
              <CheckCheck size={18} /> Marcar todo como visto
            </button>
          )}
          {nuevos.map(fila)}
          {vistos.length > 0 && <h3>Ya vistos, sin resolver</h3>}
          {vistos.map(fila)}
          {avisos.length === 0 && <p className="px-2 py-10 text-center text-muted-foreground">No hay nada que resolver ahora.</p>}
        </div>
      </dialog>
    </>
  );
}
