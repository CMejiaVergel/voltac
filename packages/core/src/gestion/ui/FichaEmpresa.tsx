"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore, CalendarClock, ChevronLeft, FileSignature, FolderPlus, Mail, MessageCircle, Pencil, Plus, TicketPlus, UserPlus } from "lucide-react";
import { COLOR_ESTADO as COLOR_CUENTA, dinero, sumar } from "@voltac/core/accounting/comun";
import { enlaceWhatsApp } from "@voltac/core/contacto";
import { avisar, confirmar, preguntar } from "@voltac/core/dialogos";
import { diasHasta, hoy, sumarDias, verDia, verInstante } from "@voltac/core/fechas";
import { CAMPO } from "@voltac/core/piezas";
import type { CorreoCorto } from "@voltac/core/panel/correo";
import type { Documento, leerEmpresa } from "@voltac/core/gestion/clientes";
import { COLOR_ESTADO, ESTADOS_PROYECTO, ESTADOS_TICKET, TIPO, tonoDe, type PersonaEmpresa } from "@voltac/core/gestion/comun";
import { cn } from "@voltac/core/utils";
import { FormularioProyecto } from "./FormularioProyecto";
import { FormularioTicket } from "./FormularioTicket";
import { FormularioEmpresa, FormularioPersona } from "./FormulariosEmpresa";
import { abrirContable, archivarEmpresa, guardarEmpresa, ponerLead } from "./acciones-clientes";
import { siglas } from "./Clientes";
import "@voltac/core/panel/gestion.css";

type Datos = NonNullable<Awaited<ReturnType<typeof leerEmpresa>>>;
const corta = { day: "numeric", month: "short", year: "numeric" } as const;

export function FichaEmpresa({ empresa: e, personas, leads, sueltos, proyectos, tickets, contable, facturas, cotizaciones, porCobrar, correos, cuentas, gestiona }: Datos & { /** Sin buzones en este panel, `null`. */ correos: CorreoCorto[] | null; cuentas: boolean; gestiona: boolean }) {
  const router = useRouter();
  const [ventana, setVentana] = React.useState<"" | "empresa" | "persona" | "proyecto" | "ticket">("");
  const [persona, setPersona] = React.useState<PersonaEmpresa | undefined>();
  const { fondo, tinta } = tonoDe(e.tono);
  const [abierto, setAbierto] = React.useState(false);

  const hacer = async (trabajo: Promise<{ error?: string }>, dicho: string) => {
    const { error } = await trabajo.catch(() => ({ error: "No hay conexión. Intenta de nuevo." }));
    avisar(error ?? dicho, error ? "mal" : "bien");
    return !error;
  };
  const siguiente = async () => {
    const que = await preguntar({ titulo: `¿Qué sigue con ${e.nombre}?`, aceptar: "Seguir", campo: { etiqueta: "Qué hay que hacer", valor: e.siguiente } });
    if (que === null) return;
    await preguntar({
      titulo: "¿Para qué día?",
      texto: "Ese día sale en el calendario y en los avisos.",
      aceptar: "Guardar",
      campo: { etiqueta: "Fecha", tipo: "date", valor: e.siguiente_en || sumarDias(hoy(), 1) },
      hacer: async (dia) => (await guardarEmpresa(e.id, { siguiente: que, siguiente_en: dia })).error,
    });
  };
  const cotizar = async () => {
    const r = await abrirContable(e.id);
    if (r.error) return avisar(r.error, "mal");
    router.push(`/admin/accounting/cotizaciones?cliente=${r.id}`);
  };
  const archivar = async () => {
    if (!e.archivada && !(await confirmar({ titulo: `¿Archivar ${e.nombre}?`, texto: "Deja de salir en las listas. No se borra nada y se puede volver a activar.", aceptar: "Archivar" }))) return;
    await hacer(archivarEmpresa(e.id, !e.archivada), e.archivada ? "Activa otra vez." : "Archivada.");
  };
  const documento = (d: Documento, href: string) => (
    <Link key={href} href={href}>
      <span><b>{d.number}</b><small>{verDia(d.issue_date)}</small></span>
      <span className="text-right"><b className="tabular-nums">{dinero(d.total, d.currency)}</b><i className={cn("rounded-full border px-2 py-0.5 text-xs font-medium not-italic", COLOR_CUENTA[d.status])}>{d.status}</i></span>
    </Link>
  );
  const tarde = e.siguiente_en && diasHasta(e.siguiente_en) < 0;
  const vencidas = porCobrar.filter((f) => f.dias < 0);

  return (
    <div className="space-y-5">
      <div className="pnl-cartel ges-cartel" style={{ "--sec": fondo, "--sec-tinta": tinta } as React.CSSProperties}>
        <Link href="/admin/clientes" className="pnl-atras pnl-solo-ancho"><ChevronLeft size={18} /> Clientes</Link>
        <div className="ges-cartel__fila">
          <i aria-hidden="true">{siglas(e.nombre)}</i>
          <div>
            <h1>{e.nombre}</h1>
            <p>{[e.sector, e.ciudad, (contable?.document_number || e.nit) && `NIT ${contable?.document_number || e.nit}`, e.archivada && "Archivada"].filter(Boolean).join(" · ") || "Completa sus datos en Editar"}</p>
          </div>
          <div className="ges-cartel__botones">
            <button type="button" onClick={() => setVentana("empresa")} className="bg-primary px-5"><Pencil size={17} /> Editar</button>
            <button type="button" onClick={() => void archivar()} className="px-4" aria-label={e.archivada ? "Volver a activar" : "Archivar"} title={e.archivada ? "Volver a activar" : "Archivar"}>{e.archivada ? <ArchiveRestore size={18} /> : <Archive size={18} />}</button>
          </div>
        </div>
      </div>

      <div className="ges-sigue">
        <CalendarClock size={22} aria-hidden="true" />
        <p>
          <b>{e.siguiente || (e.siguiente_en ? "Retomar" : "No hay un siguiente paso anotado")}</b>
          {e.siguiente_en && <span className={tarde ? "font-semibold text-red-700" : undefined}>{tarde ? "Era para el " : "Para el "}{verDia(e.siguiente_en, { weekday: "long", day: "numeric", month: "long" })}</span>}
        </p>
        <div>
          {(e.siguiente || e.siguiente_en) && <button type="button" onClick={() => void hacer(guardarEmpresa(e.id, { siguiente: "", siguiente_en: "" }), "Hecho.")}>Ya está hecho</button>}
          <button type="button" onClick={() => void siguiente()}>{e.siguiente || e.siguiente_en ? "Cambiar" : "Anotarlo"}</button>
        </div>
      </div>

      <div className="ges-ficha">
        <div>
          {correos && <Caja titulo="Correos" accion={<Link href={`/admin/bandeja?empresa=${e.id}`}><Mail size={17} /> Ver su carpeta</Link>} vacio={e.dominios.length ? "Todavía no hay correos de esta empresa." : "Escribe en Editar desde qué dominio escriben, y sus correos llegan aquí solos."}>
            {correos.map((c) => (
              <Link key={c.clave} href={`/admin/bandeja?abrir=${encodeURIComponent(c.clave)}`}>
                <span><b className={c.leido ? "font-normal" : undefined}>{c.asunto || "Sin asunto"}</b><small>{c.de}</small></span>
                <small className="shrink-0">{verInstante(c.en, { day: "numeric", month: "short" })}</small>
              </Link>
            ))}
          </Caja>}

          {gestiona && (
            <Caja titulo="Proyectos" accion={<button type="button" onClick={() => setVentana("proyecto")}><FolderPlus size={17} /> Nuevo</button>} vacio="No tiene proyectos.">
              {proyectos.map((p) => (
                <Link key={p.id} href={`/admin/gestion/${p.id}`}>
                  <i className="ges-punto" style={{ background: TIPO[p.tipo].fondo }} aria-hidden="true" />
                  <span><b>{p.nombre}</b><small>{TIPO[p.tipo].nombre} · {p.tareas ? `${p.hechas} de ${p.tareas} tareas` : "sin tareas"}{p.proximo && ` · sigue: ${p.proximo.titulo}`}</small></span>
                  <i className={cn("shrink-0 rounded-full border px-2 py-0.5 text-xs font-medium not-italic", COLOR_ESTADO[p.estado])}>{ESTADOS_PROYECTO[p.estado]}</i>
                </Link>
              ))}
            </Caja>
          )}
          {gestiona && (
            <Caja titulo="Tickets" accion={<button type="button" onClick={() => setVentana("ticket")}><TicketPlus size={17} /> Nuevo</button>} vacio="No tiene tickets.">
              {tickets.map((k) => (
                <Link key={k.id} href={`/admin/gestion?ver=tickets&ticket=${k.id}`}>
                  <span><b>{k.titulo}</b><small>#{k.id}{k.limite && k.estado !== "resuelto" && ` · para el ${verDia(k.limite, { day: "numeric", month: "long" })}`}</small></span>
                  <i className={cn("shrink-0 rounded-full border px-2 py-0.5 text-xs font-medium not-italic", COLOR_ESTADO[k.estado])}>{ESTADOS_TICKET[k.estado as keyof typeof ESTADOS_TICKET]}</i>
                </Link>
              ))}
            </Caja>
          )}
          {cuentas && (
            <Caja
              titulo="Cuentas"
              accion={<button type="button" onClick={() => void cotizar()}><FileSignature size={17} /> Cotizar</button>}
              nota={porCobrar.length ? <>Debe <b>{sumar(porCobrar, (f) => f.saldo)}</b>{vencidas.length > 0 && <span className="text-red-700">, {sumar(vencidas, (f) => f.saldo)} ya vencidos</span>}.</> : contable ? "No debe nada." : undefined}
              vacio="No se le ha cotizado ni facturado."
            >
              {[...facturas.map((f) => documento(f, `/admin/accounting/facturacion?factura=${f.id}`)), ...cotizaciones.map((q) => documento(q, `/admin/accounting/cotizaciones?cotizacion=${q.id}`))]}
            </Caja>
          )}
        </div>

        <aside>
          <Caja titulo="Personas" accion={<button type="button" onClick={() => { setPersona(undefined); setVentana("persona"); }}><UserPlus size={17} /> Agregar</button>} vacio="Agrega con quién se habla en esta empresa.">
            {personas.map((p) => {
              const wa = enlaceWhatsApp(p.telefono, `Hola, ${p.nombre.split(" ")[0]}.`);
              return (
                <div key={p.id}>
                  <button type="button" onClick={() => { setPersona(p); setVentana("persona"); }} className="min-w-0 flex-1 text-left"><b>{p.nombre}</b><small>{[p.cargo, p.correo, p.telefono].filter(Boolean).join(" · ")}</small></button>
                  {p.correo && <a href={correos ? `/admin/bandeja?para=${encodeURIComponent(p.correo)}` : `mailto:${p.correo}`} aria-label={`Escribirle a ${p.nombre}`} title="Escribirle un correo" className="ges-icono"><Mail size={18} /></a>}
                  {wa && <a href={wa} target="_blank" rel="noreferrer" aria-label={`WhatsApp a ${p.nombre}`} title="Escribirle por WhatsApp" className="ges-icono"><MessageCircle size={18} /></a>}
                </div>
              );
            })}
          </Caja>
          <Caja titulo="Leads" accion={sueltos.length > 0 && <button type="button" onClick={() => setAbierto(!abierto)}><Plus size={17} /> Unir</button>} vacio="No llegó como lead.">
            {leads.map((l) => (
              <Link key={l.id} href={`/admin/leads?id=${l.id}`}><span><b>{l.fullName}</b><small>{[l.stage, verInstante(l.createdAt, corta)].join(" · ")}</small></span></Link>
            ))}
          </Caja>
          {abierto && (
            <select aria-label="Qué lead es de esta empresa" defaultValue="" onChange={(ev) => { void hacer(ponerLead(Number(ev.target.value), e.id), "Ya es parte de esta ficha."); setAbierto(false); }} className={CAMPO}>
              <option value="" disabled>Elige el lead de esta empresa</option>
              {sueltos.map((l) => <option key={l.id} value={l.id}>{[l.fullName, l.company].filter(Boolean).join(", ")}</option>)}
            </select>
          )}
          <Caja titulo="Datos" vacio="">
            <dl className="ges-datos">
              {([["Correo", contable?.email], ["Teléfono", contable?.phone], ["Dirección", contable?.address], ["Página web", e.web], ["Escriben desde", e.dominios.join(", ")], ["Notas", e.notas]] as const).filter(([, v]) => v).map(([k, v]) => <React.Fragment key={k}><dt>{k}</dt><dd>{v}</dd></React.Fragment>)}
            </dl>
            {contable && <Link href={`/admin/accounting/clientes-proveedores?cliente=${contable.id}`}><span className="font-semibold text-primary">Sus datos para facturar</span></Link>}
          </Caja>
        </aside>
      </div>

      {ventana === "empresa" && <FormularioEmpresa empresa={e} alCerrar={() => setVentana("")} />}
      {ventana === "persona" && <FormularioPersona empresa={e.id} persona={persona} alCerrar={() => setVentana("")} />}
      {ventana === "proyecto" && <FormularioProyecto empresas={[{ id: e.id, nombre: e.nombre }]} empresa={e.id} alCerrar={() => setVentana("")} />}
      {ventana === "ticket" && <FormularioTicket empresas={[{ id: e.id, nombre: e.nombre }]} proyectos={proyectos.map((p) => ({ id: p.id, nombre: p.nombre, empresa_id: e.id }))} nuevo={{ empresa_id: e.id }} alCerrar={() => setVentana("")} />}
    </div>
  );
}

function Caja({ titulo, accion, nota, vacio, children }: { titulo: string; accion?: React.ReactNode; nota?: React.ReactNode; vacio: string; children: React.ReactNode }) {
  const hay = React.Children.count(children) > 0;
  return (
    <section className="ges-caja">
      <header><h2>{titulo}</h2>{accion}</header>
      {nota && <p className="ges-caja__nota">{nota}</p>}
      {hay ? children : <p>{vacio}</p>}
    </section>
  );
}
