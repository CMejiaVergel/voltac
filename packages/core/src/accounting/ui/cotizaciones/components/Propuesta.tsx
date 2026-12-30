"use client";

import * as React from "react";
import Link from "next/link";
import { useMarca } from "../../../../panel/marca";
import { useSesion } from "../../../../sesion-cliente";
import { FileText, Plus, Sparkles, Trash2 } from "lucide-react";
import { avisar, mensajeDe } from "../../../../dialogos";
import { pedir } from "../../../../pedir";
import { CAMPO, Campo, Cargando, Fallo, PieFormulario, Ventana } from "../../../../piezas";
import { dinero } from "../../../comun";
import { NO_INCLUYE, VACIA, pagosPara, type Propuesta as Datos } from "../../../propuesta";

type Fila = Record<string, string | number>;

function Lista({ titulo, pista, filas, campos, nueva, alCambiar }: { titulo: string; pista: string; filas: Fila[]; campos: [string, string, boolean?][]; nueva: Fila; alCambiar: (f: Fila[]) => void }) {
  const poner = (i: number, c: string, v: string) => alCambiar(filas.map((f, j) => (j === i ? { ...f, [c]: v } : f)));
  return (
    <section>
      <h4 className="text-sm font-semibold text-foreground">{titulo}</h4>
      <p className="mb-2 text-xs text-muted-foreground">{pista}</p>
      <div className="space-y-2">
        {filas.map((f, i) => (
          <div key={i} className="flex gap-2 rounded-lg border border-border p-3">
            <div className="grid min-w-0 flex-1 gap-2">
              {campos.map(([c, rotulo, largo]) =>
                largo ? (
                  <textarea key={c} rows={2} aria-label={`${rotulo} ${i + 1}`} placeholder={rotulo} value={f[c]} onChange={(e) => poner(i, c, e.target.value)} className={CAMPO} />
                ) : (
                  <input key={c} aria-label={`${rotulo} ${i + 1}`} placeholder={rotulo} value={f[c]} onChange={(e) => poner(i, c, e.target.value)} className={CAMPO} />
                ),
              )}
            </div>
            <button type="button" aria-label={`Quitar ${i + 1} de ${titulo}`} onClick={() => alCambiar(filas.filter((_, j) => j !== i))} className="h-fit rounded p-2 text-destructive hover:bg-destructive/10"><Trash2 size={15} /></button>
          </div>
        ))}
        <button type="button" onClick={() => alCambiar([...filas, nueva])} className="flex min-h-9 items-center gap-1.5 text-sm font-medium text-primary hover:underline"><Plus size={15} /> Agregar</button>
      </div>
    </section>
  );
}

/** Lo que acompaña a una cotización para volverla propuesta: el problema, la solución y el plan. */
export function Propuesta({ id, alCerrar, alGuardar }: { id: number; alCerrar: () => void; alGuardar: () => void }) {
  const [q, setQ] = React.useState<{ number: string; client_name: string; total: number; currency: string } | null>(null);
  const [d, setD] = React.useState<Datos>(VACIA);
  // El asistente es del panel de Systems y solo lo usa el dueño.
  const marca = useMarca();
  const conAsistente = useSesion()?.rol === "propietario" && marca === "systems";
  const [cambios, setCambios] = React.useState(false);
  const [existe, setExiste] = React.useState(false);
  const [fallo, setFallo] = React.useState("");
  const [guardando, setGuardando] = React.useState(false);
  const ruta = `/api/accounting/quotes/${id}`;

  React.useEffect(() => {
    pedir(ruta).then((r) => {
      setQ(r);
      setExiste(!!r.propuesta);
      setD(r.propuesta ?? { ...VACIA, no_incluye: NO_INCLUYE, pagos: pagosPara(r.total) });
    }, (e) => setFallo(mensajeDe(e)));
  }, [ruta]);
  const poner = (c: Partial<Datos>) => {
    setCambios(true);
    setD((x) => ({ ...x, ...c }));
  };
  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    const suma = d.pagos.reduce((s, p) => s + Number(p.pct), 0);
    if (d.pagos.length && suma !== 100) return setFallo(`Los pagos suman ${suma}%: tienen que sumar 100%.`);
    setGuardando(true);
    setFallo("");
    try {
      await pedir(ruta, { metodo: "PUT", datos: { propuesta: d } });
      avisar("Propuesta guardada.");
      setCambios(false);
      setExiste(true);
      alGuardar();
    } catch (e) {
      setFallo(mensajeDe(e));
    } finally {
      setGuardando(false);
    }
  };
  if (!q) return <Ventana titulo="Propuesta" alCerrar={alCerrar}>{fallo ? <div className="p-6"><Fallo texto={fallo} /></div> : <Cargando />}</Ventana>;

  const area = (c: "resumen" | "oportunidad" | "solucion" | "valor", rotulo: string, pista: string) => (
    <Campo rotulo={rotulo}><textarea rows={3} placeholder={pista} value={d[c]} onChange={(e) => poner({ [c]: e.target.value })} className={CAMPO} /></Campo>
  );
  const pide = `Escribe la propuesta comercial de la cotización ${q.number}. Pregúntame lo que te falte.`;
  return (
    <Ventana titulo={`Propuesta de ${q.number}`} detalle={`${q.client_name} · ${dinero(q.total, q.currency)}`} cambios={cambios} ancho="max-w-3xl" alCerrar={alCerrar}>
      <form onSubmit={guardar}>
        <div className="pnl-hoja-cuerpo space-y-6 p-6">
          {conAsistente && (
            <Link href={`/admin/asistente?pide=${encodeURIComponent(pide)}`} className="flex items-center gap-3 rounded-xl border border-border bg-secondary/5 px-4 py-3 text-sm hover:bg-secondary/10">
              <Sparkles size={18} className="shrink-0 text-primary" />
              <span><strong>Que la escriba el asistente.</strong> Te pregunta lo que falte y la deja aquí para revisarla.</span>
            </Link>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo rotulo="Título"><input value={d.titulo} onChange={(e) => poner({ titulo: e.target.value })} placeholder="Control de herramientas para la bodega" className={CAMPO} /></Campo>
            <Campo rotulo="A quién va dirigida"><input value={d.contacto} onChange={(e) => poner({ contacto: e.target.value })} placeholder="Nombre y cargo" className={CAMPO} /></Campo>
          </div>
          {area("resumen", "Resumen", "En dos o tres frases: qué pasa hoy y qué va a cambiar.")}
          {area("oportunidad", "La oportunidad", "Por qué vale la pena hacerlo ahora.")}
          <Lista titulo="Qué está pasando hoy" pista="De 4 a 6 problemas que el cliente reconozca." filas={d.problemas as unknown as Fila[]} campos={[["titulo", "El problema"], ["texto", "Qué le causa", true]]} nueva={{ titulo: "", texto: "" }} alCambiar={(f) => poner({ problemas: f as unknown as Datos["problemas"] })} />
          {area("solucion", "La solución", "Qué se le va a entregar, sin palabras técnicas.")}
          <Lista titulo="Qué incluye" pista="De 2 a 5 partes, cada una con lo que hace." filas={d.modulos as unknown as Fila[]} campos={[["titulo", "La parte"], ["texto", "Qué hace", true]]} nueva={{ titulo: "", texto: "" }} alCambiar={(f) => poner({ modulos: f as unknown as Datos["modulos"] })} />
          <Lista titulo="Qué no incluye" pista="Lo que evita un malentendido después." filas={d.no_incluye as unknown as Fila[]} campos={[["titulo", "Qué queda por fuera"], ["texto", "Por qué", true]]} nueva={{ titulo: "", texto: "" }} alCambiar={(f) => poner({ no_incluye: f as unknown as Datos["no_incluye"] })} />
          <Lista titulo="Plan de trabajo" pista="Las etapas y lo que el cliente revisa al terminar cada una." filas={d.fases as unknown as Fila[]} campos={[["titulo", "Etapa"], ["texto", "Qué se hace", true], ["entrega", "Qué recibe"]]} nueva={{ titulo: "", texto: "", entrega: "" }} alCambiar={(f) => poner({ fases: f as unknown as Datos["fases"] })} />
          {area("valor", "Qué gana el cliente", "Solo lo que puedas sostener.")}
          <Lista titulo="Forma de pago" pista="En porcentaje del total; debe sumar 100." filas={d.pagos as unknown as Fila[]} campos={[["cuando", "Cuándo"], ["pct", "Porcentaje"]]} nueva={{ cuando: "", pct: "" }} alCambiar={(f) => poner({ pagos: f as unknown as Datos["pagos"] })} />
        </div>
        <PieFormulario
          guardando={guardando}
          texto="Guardar propuesta"
          error={fallo}
          extra={existe && !cambios && <a href={`${ruta}/pdf?tipo=propuesta`} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-background"><FileText size={16} /> Ver el PDF</a>}
        />
      </form>
    </Ventana>
  );
}
