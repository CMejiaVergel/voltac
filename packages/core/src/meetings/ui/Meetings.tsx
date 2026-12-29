"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Plug, Plus, LogOut } from "lucide-react";
import { confirmar } from "../../dialogos";
import { cn } from "../../utils";
import { ACTIVOS, PLATAFORMA_ETIQUETA, plataformaDe, type Compromiso, type EstadoAgente, type Reunion } from "../tipos";
import { Aviso, CAMPO, Estado, Modal, PRIMARIO, SECUNDARIO, pedir } from "./comun";
import { Pendientes } from "./Pendientes";

/**
 * Portada de Meetings: el mes, lo del día elegido y los pendientes abiertos.
 *
 * Fechas como texto en hora de Colombia, igual que el calendario de contenido.
 */

const DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const aTexto = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function celdasDelMes(anio: number, mes: number): Date[] {
  const uno = new Date(anio, mes, 1);
  const vacias = (uno.getDay() + 6) % 7;
  return Array.from({ length: 42 }, (_, i) => new Date(anio, mes, 1 - vacias + i));
}

export default function MeetingsPage() {
  const hoy = aTexto(new Date());
  const [mes, setMes] = React.useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [dia, setDia] = React.useState(hoy);
  const [reuniones, setReuniones] = React.useState<Reunion[]>([]);
  const [pendientes, setPendientes] = React.useState<Compromiso[]>([]);
  const [agente, setAgente] = React.useState<EstadoAgente | null>(null);
  const [error, setError] = React.useState("");
  const [modal, setModal] = React.useState<"nueva" | "conectar" | null>(null);

  const celdas = React.useMemo(() => celdasDelMes(mes.getFullYear(), mes.getMonth()), [mes]);

  const cargar = React.useCallback(async () => {
    const r = await pedir<{ reuniones: Reunion[]; pendientes: Compromiso[]; agente: EstadoAgente }>(
      `/api/meetings?desde=${aTexto(celdas[0])}&hasta=${aTexto(celdas[41])}`,
    );
    if (!r.success) return setError(r.error);
    setError("");
    setReuniones(r.reuniones.filter((x) => x.estado !== "cancelada"));
    setPendientes(r.pendientes);
    setAgente(r.agente);
  }, [celdas]);

  React.useEffect(() => {
    void cargar();
    const t = setInterval(() => !document.hidden && void cargar(), 10_000);
    return () => clearInterval(t);
  }, [cargar]);

  const porDia = React.useMemo(() => {
    const m = new Map<string, Reunion[]>();
    for (const r of reuniones) m.set(r.inicia_en.slice(0, 10), [...(m.get(r.inicia_en.slice(0, 10)) ?? []), r]);
    return m;
  }, [reuniones]);

  const enCurso = reuniones.find((r) => ACTIVOS.includes(r.estado));
  const delDia = porDia.get(dia) ?? [];

  const alternar = async (r: Reunion) => {
    const x = await pedir(`/api/meetings/${r.id}`, "PATCH", { asistir: !r.asistir });
    if (!x.success) setError(x.error);
    void cargar();
  };

  const sacar = async (r: Reunion) => {
    if (!(await confirmar({ titulo: "¿Sacar al asistente?", texto: "Saldrá de la llamada y hará el acta con lo que lleva. La reunión sigue para los demás.", aceptar: "Sacar al asistente" }))) return;
    const x = await pedir(`/api/meetings/${r.id}`, "POST", { accion: "salir" });
    if (!x.success) setError(x.error);
    void cargar();
  };

  return (
    <div className="space-y-6">
      <div className="pnl-cartel flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-primary uppercase" style={{ fontFamily: "Akira Expanded, sans-serif" }}>
            Meetings
          </h1>
          <EstadoDelAgente agente={agente} />
        </div>
        <div className="flex flex-wrap gap-2">
          <button className={SECUNDARIO} onClick={() => setModal("conectar")}>
            <Plug size={17} /> Conectar asistente
          </button>
          <button className={PRIMARIO} onClick={() => setModal("nueva")}>
            <Plus size={18} /> Nueva reunión
          </button>
        </div>
      </div>

      {error && <Aviso>{error}</Aviso>}

      {enCurso && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-red-300 bg-red-50 px-5 py-4">
          <Estado estado={enCurso.estado} />
          <span className="font-semibold mr-auto">{enCurso.titulo}</span>
          <button className={SECUNDARIO} onClick={() => void sacar(enCurso)}><LogOut size={16} /> Sacar al asistente</button>
          <Link href={`/admin/meetings/${enCurso.id}`} className={PRIMARIO}>Abrir la sala</Link>
        </div>
      )}

      <div className="grid lg:grid-cols-[minmax(0,1fr)_22rem] gap-6 items-start">
        <div>
          <div className="flex items-center gap-2 mb-3">
            <button aria-label="Mes anterior" className="p-2 rounded-lg border border-border hover:bg-muted" onClick={() => setMes(new Date(mes.getFullYear(), mes.getMonth() - 1, 1))}>
              <ChevronLeft size={18} />
            </button>
            <span className="font-semibold min-w-[10rem] text-center first-letter:uppercase">
              {mes.toLocaleDateString("es-CO", { month: "long", year: "numeric" })}
            </span>
            <button aria-label="Mes siguiente" className="p-2 rounded-lg border border-border hover:bg-muted" onClick={() => setMes(new Date(mes.getFullYear(), mes.getMonth() + 1, 1))}>
              <ChevronRight size={18} />
            </button>
            <button
              className="ml-2 text-sm text-primary font-medium hover:underline"
              onClick={() => {
                setMes(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
                setDia(hoy);
              }}
            >
              Hoy
            </button>
          </div>

          <div className="pnl-mes bg-card border border-border rounded-xl overflow-hidden">
            <div className="grid grid-cols-7 bg-muted/50 border-b border-border">
              {DIAS.map((d) => (
                <div key={d} className="py-2 text-xs font-semibold text-muted-foreground text-center">{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {celdas.map((d) => {
                const t = aTexto(d);
                const items = porDia.get(t) ?? [];
                return (
                  <button
                    key={t}
                    onClick={() => setDia(t)}
                    aria-pressed={dia === t}
                    data-hoy={t === hoy || undefined}
                    className={cn(
                      "min-w-0 min-h-[4rem] sm:min-h-[5.5rem] border-b border-r border-border p-1.5 text-left align-top transition-colors",
                      d.getMonth() !== mes.getMonth() && "bg-muted/30 text-muted-foreground",
                      dia === t ? "bg-primary/5 ring-1 ring-inset ring-primary/40" : "hover:bg-muted/50",
                    )}
                  >
                    <span className={cn("inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-semibold", t === hoy && "bg-primary text-white")}>
                      {d.getDate()}
                    </span>
                    {items.length > 0 && <span className="sm:hidden block mt-1 mx-auto w-2 h-2 rounded-full bg-primary" />}
                    <div className="hidden sm:block space-y-1 mt-1">
                      {items.slice(0, 2).map((r) => (
                        <div key={r.id} className={cn("rounded bg-primary/10 text-primary px-1.5 py-0.5 text-[11px] font-medium truncate", !r.asistir && "opacity-50")}>
                          {r.inicia_en.slice(11)} {r.titulo}
                        </div>
                      ))}
                      {items.length > 2 && <p className="text-[11px] text-muted-foreground pl-1">+{items.length - 2} más</p>}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <section className="bg-card border border-border rounded-xl p-5">
            <h2 className="font-semibold first-letter:uppercase mb-3">
              {new Date(`${dia}T12:00`).toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long" })}
            </h2>
            {!delDia.length && <p className="text-sm text-muted-foreground">Sin reuniones este día.</p>}
            <ul className="divide-y divide-border">
              {delDia.map((r) => (
                <li key={r.id} className="py-3 first:pt-0 last:pb-0">
                  <Link href={`/admin/meetings/${r.id}`} className="block group">
                    <p className="text-sm font-semibold group-hover:text-primary">{r.titulo}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {r.inicia_en.slice(11)} · {r.duracion_min} min · {PLATAFORMA_ETIQUETA[r.plataforma]}
                    </p>
                  </Link>
                  {r.estado === "programada" ? (
                    <label className="mt-2 flex items-center gap-2 text-xs">
                      <input type="checkbox" checked={r.asistir} onChange={() => alternar(r)} className="h-4 w-4 accent-primary" />
                      El asistente entra solo
                    </label>
                  ) : (
                    <div className="mt-2"><Estado estado={r.estado} /></div>
                  )}
                </li>
              ))}
            </ul>
          </section>

          <section className="bg-card border border-border rounded-xl p-5">
            <h2 className="font-semibold mb-1">Pendientes de reuniones</h2>
            {pendientes.length ? (
              <Pendientes items={pendientes} onCambio={cargar} />
            ) : (
              <p className="text-sm text-muted-foreground">Nada pendiente. Aquí aparecerá lo que salga de cada acta.</p>
            )}
          </section>
        </div>
      </div>

      {modal === "nueva" && <NuevaReunion dia={dia} hoy={hoy} onCerrar={() => setModal(null)} onLista={cargar} />}
      {modal === "conectar" && <Conectar agente={agente} onCerrar={() => { setModal(null); void cargar(); }} />}
    </div>
  );
}

function EstadoDelAgente({ agente }: { agente: EstadoAgente | null }) {
  if (!agente) return <p className="text-sm text-muted-foreground mt-1">Cargando…</p>;
  const problema = agente.claude && !["ok", "sin usar todavía"].includes(agente.claude) ? agente.claude : null;
  return (
    <div className="mt-1 text-sm">
      <p className="flex items-center gap-2">
        <span className={cn("w-2 h-2 rounded-full", agente.conectado ? "bg-emerald-600" : "bg-slate-400")} />
        {agente.conectado
          ? `Asistente conectado. Calendario: ${agente.calendario ?? "sin datos"}.`
          : agente.configurado
            ? "El asistente no está conectado: no entrará a las reuniones hasta que vuelva."
            : "Todavía no hay asistente conectado."}
      </p>
      <CuotaClaude cuota={agente.cuota} />
      {agente.conectado && problema && <p className="text-destructive mt-1">{problema}</p>}
    </div>
  );
}

function CuotaClaude({ cuota: c }: { cuota: EstadoAgente["cuota"] }) {
  if (!c) return null;
  const parte = (n: number | null, de: string, r: string | null) => (n === null ? null : `${n} % ${de}${r ? ` (se reinicia: ${r})` : ""}`);
  const partes = [parte(c.sesion, "de las 5 horas", c.sesion_reinicia), parte(c.semana, "de la semana", c.semana_reinicia)].filter(Boolean);
  const alto = Math.max(c.sesion ?? 0, c.semana ?? 0) >= 80;
  return (
    <p className={cn("mt-1", alto ? "text-destructive font-medium" : "text-muted-foreground")}>
      Uso de tu plan de Claude: {partes.join(" · ")}. Leído {c.leida_en.replace("T", " ")}.
    </p>
  );
}

function NuevaReunion({ dia, hoy, onCerrar, onLista }: { dia: string; hoy: string; onCerrar: () => void; onLista: () => void }) {
  const router = useRouter();
  const [enlace, setEnlace] = React.useState("");
  const [error, setError] = React.useState("");
  const [enviando, setEnviando] = React.useState(false);
  const plataforma = plataformaDe(enlace.trim());

  const enviar = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const boton = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const ya = boton?.value === "ya";
    const f = new FormData(e.currentTarget);
    setEnviando(true);
    const r = await pedir<{ id: number }>("/api/meetings", "POST", {
      titulo: f.get("titulo"),
      enlace,
      contexto_previo: f.get("contexto"),
      duracion_min: Number(f.get("duracion")),
      ...(ya ? { entrar_ya: true } : { inicia_en: `${f.get("fecha")}T${f.get("hora")}` }),
    });
    setEnviando(false);
    if (!r.success) return setError(r.error);
    if (ya) return router.push(`/admin/meetings/${r.id}`);
    onLista();
    onCerrar();
  };

  return (
    <Modal titulo="Nueva reunión" onCerrar={onCerrar}>
      <form onSubmit={enviar} className="space-y-4">
        {error && <Aviso>{error}</Aviso>}
        <label className="block text-sm font-medium">
          Enlace de la llamada
          <input className={cn(CAMPO, "mt-1")} type="url" required autoFocus value={enlace} onChange={(e) => setEnlace(e.target.value)} placeholder="https://meet.google.com/…" />
          <span className="text-xs text-muted-foreground font-normal">
            {plataforma ? PLATAFORMA_ETIQUETA[plataforma] : "Google Meet, Teams o Zoom"}
          </span>
        </label>
        <label className="block text-sm font-medium">
          Título
          <input name="titulo" className={cn(CAMPO, "mt-1")} />
        </label>
        <label className="block text-sm font-medium">
          Qué debe saber el asistente antes de empezar
          <textarea name="contexto" rows={3} className={cn(CAMPO, "mt-1")} placeholder="Quién es el cliente, qué quieres lograr, qué precio no puedes bajar…" />
        </label>
        <div className="grid grid-cols-3 gap-3">
          <label className="block text-sm font-medium">Fecha<input name="fecha" type="date" required defaultValue={dia < hoy ? hoy : dia} className={cn(CAMPO, "mt-1")} /></label>
          <label className="block text-sm font-medium">Hora<input name="hora" type="time" required defaultValue="09:00" className={cn(CAMPO, "mt-1")} /></label>
          <label className="block text-sm font-medium">Minutos<input name="duracion" type="number" min={5} max={720} defaultValue={60} className={cn(CAMPO, "mt-1")} /></label>
        </div>
        <div className="pnl-botonera flex flex-wrap justify-end gap-2 pt-2">
          <button value="ya" className={SECUNDARIO} disabled={enviando || !plataforma}>Entrar ahora</button>
          <button value="programar" className={PRIMARIO} disabled={enviando || !plataforma}>Programar</button>
        </div>
      </form>
    </Modal>
  );
}

function Conectar({ agente, onCerrar }: { agente: EstadoAgente | null; onCerrar: () => void }) {
  const [clave, setClave] = React.useState("");
  const [error, setError] = React.useState("");
  const [copiada, setCopiada] = React.useState(false);

  return (
    <Modal titulo="Conectar asistente" onCerrar={onCerrar}>
      <div className="space-y-4 text-sm">
        <p>
          El asistente corre en tu PC y usa tu plan de Claude. Crea una clave y pégala como <code>PANEL_CLAVE</code> en el
          archivo <code>agente-reuniones/.env</code>.
        </p>
        {error && <Aviso>{error}</Aviso>}
        {clave ? (
          <>
            <code className="block break-all rounded-xl bg-muted p-3 text-xs">{clave}</code>
            <p className="text-muted-foreground">Cópiala ahora: no se vuelve a mostrar.</p>
            <button
              className={PRIMARIO}
              onClick={() => navigator.clipboard.writeText(clave).then(() => setCopiada(true), () => setError("No se pudo copiar. Selecciónala a mano."))}
            >
              {copiada ? "Clave copiada" : "Copiar clave"}
            </button>
          </>
        ) : (
          <>
            {agente?.configurado && <p className="text-muted-foreground">Ya hay una clave. Si creas otra, la anterior deja de servir.</p>}
            <button
              className={PRIMARIO}
              onClick={async () => {
                const r = await pedir<{ clave: string }>("/api/meetings/clave", "POST");
                if (r.success) setClave(r.clave);
                else setError(r.error);
              }}
            >
              Crear clave
            </button>
          </>
        )}
      </div>
    </Modal>
  );
}
