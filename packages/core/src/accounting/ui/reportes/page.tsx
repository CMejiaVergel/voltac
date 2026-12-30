"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowDown, ArrowLeft, ArrowUp, BookmarkPlus, Check, CircleAlert, Columns3, FileSpreadsheet, FileText, Filter, Loader2, Star, Trash2, X } from "lucide-react";
import { avisar, confirmar, mensajeDe, preguntar } from "../../../dialogos";
import { hoy, verDia } from "../../../fechas";
import { cn } from "../../../utils";
import { pedir } from "../../../pedir";
import { CAMPO, Campo, Cargando, Fallo } from "../../../piezas";
import { GRUPOS, INFORMES, esInforme, type AjustesVista, type ColumnaInforme, type FilaInforme, type IdInforme, type Informe, type Vista } from "../../catalogo";
import { aplicarVista } from "../../vista";
import { PERIODOS, Periodo, rangoDe, type IdPeriodo, type Rango } from "../Periodo";

const RUTA = "/admin/accounting/reportes";
const RANGOS = Object.fromEntries((Object.keys(PERIODOS) as IdPeriodo[]).filter((p) => !["todo", "otro"].includes(p)).map((p) => [p, rangoDe(p)]));
const BOTON = "flex min-h-9 items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-secondary/5 disabled:opacity-60";
const cifra = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 2 });
const plata = new Intl.NumberFormat("es-CO", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
const centavos = new Intl.NumberFormat("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function verCelda(c: ColumnaInforme, v: FilaInforme[string], f: FilaInforme) {
  if (v === null || v === undefined || v === "") return "";
  // Los títulos y totales van en la primera columna, sea del tipo que sea.
  if (f._tipo && typeof v === "string") return v;
  if (c.tipo === "fecha") return verDia(String(v));
  if (c.tipo === "plata") return (f.moneda && f.moneda !== "COP" ? centavos : plata).format(Number(v));
  if (c.tipo === "pct") return `${cifra.format(Number(v))}%`;
  return c.tipo === "numero" ? cifra.format(Number(v)) : String(v);
}

function Catalogo({ alAbrir }: { alAbrir: (id: IdInforme, ajustes?: AjustesVista) => void }) {
  const [vistas, setVistas] = React.useState<Vista[]>([]);
  const cargar = React.useCallback(() => pedir<Vista[]>("/api/accounting/vistas").then(setVistas, () => {}), []);
  React.useEffect(() => void cargar(), [cargar]);
  const quitar = (v: Vista) =>
    confirmar({ titulo: `¿Quitar «${v.nombre}»?`, texto: "Se quita de tus informes. Los datos no cambian.", aceptar: "Quitar", peligro: true, hacer: async () => { await pedir(`/api/accounting/vistas?id=${v.id}`, { metodo: "DELETE" }); await cargar(); } });

  return (
    <div className="space-y-6">
      <div className="pnl-encabezado">
        <h2 className="text-2xl font-bold text-secondary">Informes</h2>
        <p className="mt-1 text-sm text-muted-foreground">Elige uno. Adentro puedes filtrarlo, escoger las columnas, guardarlo a tu gusto y descargarlo en Excel o PDF.</p>
      </div>
      {vistas.length > 0 && (
        <section>
          <h3 className="mb-2 font-semibold text-foreground">Los que tú armaste</h3>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {vistas.map((v) => (
              <li key={v.id} className="flex items-center rounded-xl border border-border bg-background shadow-sm transition-colors hover:border-primary">
                <button type="button" onClick={() => alAbrir(v.informe, v.ajustes)} className="flex min-w-0 flex-1 items-center gap-3 p-4 text-left">
                  <Star size={18} className="shrink-0 text-amber-500" />
                  <span className="min-w-0"><span className="block font-semibold text-foreground">{v.nombre}</span><span className="text-xs text-muted-foreground">{INFORMES[v.informe]?.nombre}</span></span>
                </button>
                <button type="button" aria-label={`Quitar ${v.nombre}`} onClick={() => void quitar(v)} className="mr-2 rounded p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"><Trash2 size={15} /></button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {Object.entries(GRUPOS).map(([grupo, ids]) => (
        <section key={grupo}>
          <h3 className="mb-2 font-semibold text-foreground">{grupo}</h3>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {ids.map((id) => (
              <li key={id}>
                <button type="button" onClick={() => alAbrir(id)} className="h-full w-full rounded-xl border border-border bg-background p-4 text-left shadow-sm transition-colors hover:border-primary">
                  <span className="block font-semibold text-foreground">{INFORMES[id].nombre}</span>
                  <span className="mt-0.5 block text-sm text-muted-foreground">{INFORMES[id].que}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Filtro({ c, filas, valor, alCambiar }: { c: ColumnaInforme; filas: FilaInforme[]; valor: string; alCambiar: (v: string) => void }) {
  const valores = React.useMemo(() => (c.tipo === "texto" ? [...new Set(filas.map((f) => String(f[c.id] ?? "")).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es", { numeric: true })) : []), [c, filas]);
  return (
    <Campo rotulo={c.titulo}>
      {c.tipo === "fecha" ? (
        <select value={valor} onChange={(e) => alCambiar(e.target.value)} className={CAMPO}>
          <option value="">Cualquier fecha</option>
          <option value="pasadas">Antes de hoy</option>
          {Object.keys(RANGOS).map((p) => <option key={p} value={p}>{PERIODOS[p as IdPeriodo]}</option>)}
        </select>
      ) : c.tipo === "texto" && valores.length <= 40 ? (
        <select value={valor} onChange={(e) => alCambiar(e.target.value)} className={CAMPO}>
          <option value="">Todos</option>
          {valores.map((v) => <option key={v} value={`=${v}`}>{v}</option>)}
        </select>
      ) : c.tipo === "texto" ? (
        <input value={valor} onChange={(e) => alCambiar(e.target.value)} placeholder="Contiene…" className={CAMPO} />
      ) : (
        <input type="number" inputMode="decimal" value={valor} onChange={(e) => alCambiar(e.target.value)} placeholder="Desde…" onWheel={(e) => e.currentTarget.blur()} className={CAMPO} />
      )}
    </Campo>
  );
}

function Ver({ id, cuenta, inicial, alVolver, alIr }: { id: IdInforme; cuenta: string; inicial?: AjustesVista; alVolver: () => void; alIr: (id: IdInforme, cuenta: string, rango: Rango) => void }) {
  const d = INFORMES[id];
  const de = (PERIODOS[inicial?.periodo as IdPeriodo] ? inicial!.periodo : "ano") as IdPeriodo;
  const [periodo, setPeriodo] = React.useState<IdPeriodo>(rangoInicial ? (rangoInicial.desde ? "otro" : "todo") : de);
  const [rango, setRango] = React.useState<Rango>(() => rangoInicial ?? rangoDe(de));
  const [a, setA] = React.useState<AjustesVista>(inicial ?? {});
  const [informe, setInforme] = React.useState<Informe | null>(null);
  const [fallo, setFallo] = React.useState("");
  const [abierto, setAbierto] = React.useState<"" | "filtros" | "columnas">(Object.keys(inicial?.filtros ?? {}).length ? "filtros" : "");
  const [bajando, setBajando] = React.useState("");
  const poner = (c: Partial<AjustesVista>) => setA((x) => ({ ...x, ...c }));

  const cargar = React.useCallback(() => {
    setFallo("");
    // Un corte a fin de año mostraría hoy lo mismo: se lee mejor con la fecha de verdad.
    const hasta = !rango.hasta || (d.tiempo === "corte" && rango.hasta > hoy()) ? hoy() : rango.hasta;
    pedir<Informe>(`/api/accounting/informes?${new URLSearchParams({ id, desde: rango.desde || "2000-01-01", hasta: hasta < (rango.desde || "2000-01-01") ? rango.desde : hasta, ...(cuenta ? { cuenta } : {}) })}`).then(setInforme, (e) => setFallo(mensajeDe(e)));
  }, [id, rango, cuenta, d.tiempo]);
  React.useEffect(cargar, [cargar]);

  const visto = React.useMemo(() => (informe ? aplicarVista(informe, a, !!d.fijo, RANGOS) : null), [informe, a, d.fijo]);
  // En un estado financiero lo que se lee es el concepto; el código de la cuenta estorba en el celular.
  const guia = visto?.columnas[0]?.id === "codigo" && visto.columnas[1]?.id === "nombre" ? 1 : 0;
  const orilla = (i: number) => cn(i < guia && "hidden sm:table-cell", i === guia && "sticky left-0 z-10 bg-background");
  const activos = Object.values(a.filtros ?? {}).filter(Boolean).length;

  const bajar = async (formato: "pdf" | "excel") => {
    if (!informe || !visto) return;
    setBajando(formato);
    try {
      const filtrado = activos ? ` · ${activos} ${activos === 1 ? "filtro aplicado" : "filtros aplicados"}` : "";
      const res = await fetch("/api/accounting/informes/archivo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, titulo: informe.titulo, periodo: informe.periodo + filtrado, columnas: visto.columnas, filas: visto.filas, notas: informe.notas, formato }) });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? "No se pudo armar el archivo.");
      const enlace = document.createElement("a");
      enlace.href = URL.createObjectURL(await res.blob());
      enlace.download = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? `${id}.${formato === "pdf" ? "pdf" : "xlsx"}`;
      enlace.click();
      setTimeout(() => URL.revokeObjectURL(enlace.href), 5000);
    } catch (e) {
      avisar(mensajeDe(e), "mal");
    } finally {
      setBajando("");
    }
  };
  const guardar = () =>
    preguntar({
      titulo: "Guardar este informe",
      texto: "Queda en «Los que tú armaste», con sus filtros y columnas. Siempre con los datos del día.",
      aceptar: "Guardar",
      campo: { etiqueta: "Nombre", valor: "" },
      hacer: async (nombre) => {
        await pedir("/api/accounting/vistas", { metodo: "POST", datos: { nombre, informe: id, ajustes: { ...a, periodo } } });
        avisar("Informe guardado.");
      },
    });

  return (
    <div className="space-y-5">
      <div>
        <button type="button" onClick={alVolver} className="mb-2 flex min-h-9 items-center gap-1.5 text-sm font-medium text-primary hover:underline"><ArrowLeft size={15} /> Todos los informes</button>
        <h2 className="text-2xl font-bold text-secondary">{d.nombre}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{d.que}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {d.tiempo !== "hoy" && <Periodo id={periodo} rango={rango} alCambiar={(p, r) => { setPeriodo(p); setRango(r); }} />}
        {!d.fijo && informe && (
          <>
            <button type="button" aria-expanded={abierto === "filtros"} onClick={() => setAbierto(abierto === "filtros" ? "" : "filtros")} className={BOTON}><Filter size={15} /> Filtrar{activos > 0 && ` (${activos})`}</button>
            <select aria-label="Agrupar por" value={a.agrupar ?? ""} onChange={(e) => poner({ agrupar: e.target.value })} className="min-h-9 rounded-lg border border-border bg-background px-3 text-sm text-foreground">
              <option value="">Sin agrupar</option>
              {informe.columnas.filter((c) => c.tipo === "texto").map((c) => <option key={c.id} value={c.id}>Por {c.titulo.toLowerCase()}</option>)}
            </select>
          </>
        )}
        <button type="button" aria-expanded={abierto === "columnas"} onClick={() => setAbierto(abierto === "columnas" ? "" : "columnas")} className={BOTON}><Columns3 size={15} /> Columnas</button>
        <button type="button" onClick={() => void guardar()} className={cn(BOTON, "sm:ml-auto")}><BookmarkPlus size={15} /> Guardar</button>
        <button type="button" disabled={!visto || !!bajando} onClick={() => void bajar("excel")} className={BOTON}>{bajando === "excel" ? <Loader2 size={15} className="animate-spin" /> : <FileSpreadsheet size={15} />} Excel</button>
        <button type="button" disabled={!visto || !!bajando} onClick={() => void bajar("pdf")} className={BOTON}>{bajando === "pdf" ? <Loader2 size={15} className="animate-spin" /> : <FileText size={15} />} PDF</button>
      </div>

      {abierto === "filtros" && informe && !d.fijo && (
        <div className="rounded-xl border border-border bg-secondary/5 p-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {informe.columnas.map((c) => <Filtro key={c.id} c={c} filas={informe.filas} valor={a.filtros?.[c.id] ?? ""} alCambiar={(v) => poner({ filtros: { ...a.filtros, [c.id]: v } })} />)}
          </div>
          {activos > 0 && <button type="button" onClick={() => poner({ filtros: {} })} className="mt-3 flex min-h-9 items-center gap-1.5 text-sm font-medium text-primary hover:underline"><X size={14} /> Quitar los filtros</button>}
        </div>
      )}
      {abierto === "columnas" && informe && (
        <div className="flex flex-wrap gap-x-5 gap-y-1 rounded-xl border border-border bg-secondary/5 p-4">
          {informe.columnas.map((c) => {
            const puestas = a.columnas?.length ? a.columnas : informe.columnas.map((x) => x.id);
            const esta = puestas.includes(c.id);
            return (
              <label key={c.id} className="flex min-h-9 items-center gap-2 text-sm">
                <input type="checkbox" checked={esta} disabled={esta && puestas.length === 1} onChange={() => poner({ columnas: esta ? puestas.filter((x) => x !== c.id) : [...puestas, c.id] })} className="h-4 w-4" /> {c.titulo}
              </label>
            );
          })}
        </div>
      )}

      {fallo && <Fallo texto={fallo} reintentar={cargar} />}
      {!informe || !visto ? !fallo && <Cargando texto="Calculando…" /> : (
        <>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <span>{informe.periodo}</span>
            {!d.fijo && <span>{visto.cuantas} de {informe.filas.length} registros</span>}
            {informe.cuadre && <span className={cn("flex items-center gap-1.5 font-medium", informe.cuadre.bien ? "text-green-700" : "text-red-700")}>{informe.cuadre.bien ? <Check size={15} /> : <CircleAlert size={15} />} {informe.cuadre.texto}</span>}
          </p>
          {d.fijo && informe.avisos.length > 0 && (
            <ul className="space-y-1 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              {informe.avisos.map((x) => <li key={x.texto} className="flex gap-2"><CircleAlert size={16} className="mt-0.5 shrink-0" /> <span>{x.texto} {x.enlace && <Link href={x.enlace} className="font-semibold underline underline-offset-4">Corregir</Link>}</span></li>)}
            </ul>
          )}
          <div className="overflow-x-auto rounded-xl border border-border bg-background shadow-sm">
            <table className="w-full text-sm">
              <thead className="border-b border-border text-xs font-medium text-muted-foreground">
                <tr>
                  {visto.columnas.map((c, i) => {
                    const deTexto = ["texto", "fecha"].includes(c.tipo);
                    return (
                      <th key={c.id} aria-sort={a.orden === c.id ? (a.baja ? "descending" : "ascending") : undefined} className={cn("whitespace-nowrap px-4 py-3", deTexto ? "text-left" : "text-right", orilla(i))}>
                        {d.fijo ? c.titulo : (
                          <button type="button" onClick={() => poner(a.orden === c.id ? (a.baja ? { orden: "", baja: false } : { baja: true }) : { orden: c.id, baja: false })} className="inline-flex items-center gap-1 hover:text-foreground">
                            {c.titulo} {a.orden === c.id && (a.baja ? <ArrowDown size={12} /> : <ArrowUp size={12} />)}
                          </button>
                        )}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {!visto.filas.length && <tr><td colSpan={visto.columnas.length} className="px-4 py-8 text-center text-muted-foreground">{informe.filas.length ? "Nada coincide con esos filtros." : "No hay nada registrado en este periodo."}</td></tr>}
                {visto.filas.slice(0, 1000).map((f, i) => (
                  <tr key={i} className={cn("border-b border-border last:border-0", f._tipo === "titulo" && "font-semibold text-secondary", f._tipo === "subtotal" && "font-semibold", f._tipo === "total" && "border-t-2 border-t-secondary/40 font-bold")}>
                    {visto.columnas.map((c, j) => {
                      const texto = verCelda(c, f[c.id], f);
                      const interno = f._enlace?.startsWith("?");
                      return (
                        <td key={c.id} style={j === guia && f._nivel ? { paddingLeft: 16 + f._nivel * 18 } : undefined} className={cn("px-4 py-2.5 text-foreground", ["texto", "fecha"].includes(c.tipo) ? "min-w-28" : "whitespace-nowrap text-right tabular-nums", c.tipo === "plata" && Number(f[c.id]) < 0 && "text-red-600", orilla(j), j === guia && "max-w-44 sm:max-w-none")}>
                          {j === guia && f._enlace && texto ? (
                            interno ? (
                              <button type="button" onClick={() => { const q = new URLSearchParams(f._enlace!.slice(1)); const ver = q.get("ver"); if (esInforme(ver)) alIr(ver, q.get("cuenta") ?? "", rango); }} className="text-left underline decoration-border underline-offset-4 hover:decoration-current">{texto}</button>
                            ) : <Link href={f._enlace} className="underline decoration-border underline-offset-4 hover:decoration-current">{texto}</Link>
                          ) : texto}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {visto.filas.length > 1000 && <p className="text-sm text-muted-foreground">Se muestran las primeras 1.000 filas. El Excel las trae todas.</p>}
          {informe.notas.map((n) => <p key={n} className="text-xs text-muted-foreground">{n}</p>)}
        </>
      )}
    </div>
  );
}
/** El rango con que se venía, al pasar de un informe al detalle de una cuenta. */
let rangoInicial: Rango | null = null;

/** Los enlaces de antes, que siguen en avisos y correos. */
const ANTES: Record<string, IdInforme> = { cartera: "cobrar", resultado: "resultados", impuestos: "iva" };

export default function InformesPage() {
  const [que, setQue] = React.useState<{ id: IdInforme; cuenta: string; ajustes?: AjustesVista } | null | undefined>(undefined);
  React.useEffect(() => {
    const leer = () => {
      const q = new URLSearchParams(window.location.search);
      const ver = ANTES[q.get("ver") ?? ""] ?? q.get("ver");
      const vista = Number(q.get("vista"));
      if (vista) {
        void pedir<Vista[]>("/api/accounting/vistas").then((l) => {
          const v = l.find((x) => x.id === vista);
          setQue(v ? { id: v.informe, cuenta: "", ajustes: v.ajustes } : null);
        }, () => setQue(null));
      } else setQue(esInforme(ver) ? { id: ver, cuenta: q.get("cuenta") ?? "" } : null);
    };
    leer();
    window.addEventListener("popstate", leer);
    return () => window.removeEventListener("popstate", leer);
  }, []);
  const ir = (n: typeof que, r: Rango | null = null) => {
    rangoInicial = r;
    setQue(n);
    window.history.pushState(null, "", n ? `${RUTA}?ver=${n.id}${n.cuenta ? `&cuenta=${n.cuenta}` : ""}` : RUTA);
    document.querySelector(".pnl-lienzo")?.scrollTo(0, 0);
  };
  if (que === undefined) return <Cargando />;
  if (!que) return <Catalogo alAbrir={(id, ajustes) => ir({ id, cuenta: "", ajustes })} />;
  return <Ver key={`${que.id}-${que.cuenta}-${JSON.stringify(que.ajustes ?? "")}`} id={que.id} cuenta={que.cuenta} inicial={que.ajustes} alVolver={() => ir(null)} alIr={(id, cuenta, r) => ir({ id, cuenta }, r)} />;
}
