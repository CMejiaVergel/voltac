"use client";

import * as React from "react";
import { ArrowDown, ArrowUp, Loader2, Plus, X } from "lucide-react";
import { avisar, mensajeDe } from "@voltac/core/dialogos";
import { BotonIcono, CAMPO, Campo, PieFormulario, Ventana } from "@voltac/core/piezas";
import { Portada } from "@/components/panel/Portada";
import { BLOQUES, bloqueDe, type CampoBloque, type Datos, type Fila, type Rejilla } from "@/lib/articulo/bloques";
import { PIEZAS } from "@/lib/articulo/piezas";
import { ICONOS, type Pedido } from "./NodoBloque";
import { subirFoto, tablaPegada } from "./pegado";

/** Todos los bloques, para escoger cuál poner. */
export function Paleta({ alElegir, alCerrar }: { alElegir: (tipo: string) => void; alCerrar: () => void }) {
  const grupos = ["Explicar", "Mostrar", "Cerrar"] as const;
  return (
    <Ventana titulo="Agregar un bloque" detalle="Va debajo del párrafo donde está el cursor." ancho="max-w-3xl" alCerrar={alCerrar}>
      <div className="pnl-hoja-cuerpo space-y-6 p-6">
        {grupos.map((g) => (
          <section key={g}>
            <h4 className="mb-2 font-semibold">{g === "Explicar" ? "Para explicar" : g === "Mostrar" ? "Para mostrar" : "Para cerrar"}</h4>
            <ul className="pnl-paleta">
              {(Object.keys(BLOQUES) as (keyof typeof BLOQUES)[])
                .filter((t) => BLOQUES[t].grupo === g)
                .map((t) => {
                  const Icono = ICONOS[t];
                  return (
                    <li key={t}>
                      <button type="button" onClick={() => alElegir(t)}>
                        <Icono size={22} aria-hidden="true" />
                        <span>
                          <strong>{BLOQUES[t].nombre}</strong>
                          {BLOQUES[t].para}
                        </span>
                      </button>
                    </li>
                  );
                })}
            </ul>
          </section>
        ))}
      </div>
    </Ventana>
  );
}

/** El formulario de un bloque. Sale de sus `campos`: agregar un bloque nuevo no necesita tocar esto. */
export function FormularioBloque({ pedido, alCerrar }: { pedido: Pedido; alCerrar: () => void }) {
  const b = bloqueDe(pedido.tipo)!;
  const [d, setD] = React.useState(pedido.datos);
  const [falta, setFalta] = React.useState("");
  /** Mientras la foto sube no se puede poner el bloque: saldría que le falta la foto. */
  const [subiendo, setSubiendo] = React.useState(false);

  const listo = (igual = false) => {
    const queda = b.falta(d);
    if (queda && !igual) return setFalta(queda);
    pedido.guardar(d);
    alCerrar();
  };

  return (
    <Ventana titulo={b.nombre} detalle={b.para} ancho="max-w-3xl" cambios={JSON.stringify(d) !== JSON.stringify(pedido.datos)} alCerrar={alCerrar}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          listo();
        }}
      >
        <div className="pnl-hoja-cuerpo space-y-5 p-6">
          {b.campos.map((c) => (
            <Control key={c.clave} campo={c} valor={d[c.clave]} alCambiar={(v) => setD((x) => ({ ...x, [c.clave]: v }))} alSubir={setSubiendo} />
          ))}
        </div>
        <PieFormulario
          guardando={subiendo}
          texto={pedido.nuevo ? "Ponerlo" : "Listo"}
          error={falta}
          extra={falta && <button type="button" onClick={() => listo(true)} className="rounded-lg border border-border bg-white px-6 py-2 text-sm font-medium text-foreground">Dejarlo así por ahora</button>}
        />
      </form>
    </Ventana>
  );
}

type Valor = Datos[string] | undefined;

function Control({ campo: c, valor, alCambiar, alSubir }: { campo: CampoBloque; valor: Valor; alCambiar: (v: Datos[string]) => void; alSubir?: (subiendo: boolean) => void }) {
  const ayuda = c.ayuda && <p className="mt-1 text-sm text-muted-foreground">{c.ayuda}</p>;
  const t = typeof valor === "string" ? valor : "";
  const escribe = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => alCambiar(e.target.value);
  switch (c.tipo) {
    case "filas":
      return <Filas campo={c} valor={(valor ?? []) as Fila[]} alCambiar={alCambiar} />;
    case "rejilla":
      return <CampoRejilla campo={c} valor={(valor ?? []) as Rejilla} alCambiar={alCambiar} />;
    case "foto":
      return <CampoFoto campo={c} valor={t} alCambiar={alCambiar} alSubir={alSubir} />;
    case "pieza":
      return (
        <fieldset>
          <legend className="mb-1 text-sm font-medium">{c.rotulo}</legend>
          <div className="pnl-piezas">
            {Object.entries(PIEZAS).map(([clave, p]) => (
              <label key={clave}>
                <input type="radio" name="pieza" value={clave} checked={t === clave} onChange={escribe} className="accent-primary" />
                <span>
                  <strong>{p.nombre}</strong>
                  {p.para}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      );
    default:
      return (
        <div>
          <Campo rotulo={c.rotulo}>
            {c.tipo === "opcion" ? (
              <select value={t} onChange={escribe} className={CAMPO}>
                {c.opciones!.map(([v, nombre]) => <option key={v} value={v}>{nombre}</option>)}
              </select>
            ) : c.tipo === "parrafo" ? (
              <textarea rows={3} value={t} onChange={escribe} placeholder={c.ejemplo} className={`${CAMPO} pnl-crece`} />
            ) : (
              <input value={t} onChange={escribe} placeholder={c.ejemplo && `Ej.: ${c.ejemplo}`} className={CAMPO} />
            )}
          </Campo>
          {ayuda}
        </div>
      );
  }
}

function Filas({ campo: c, valor, alCambiar }: { campo: CampoBloque; valor: Fila[]; alCambiar: (v: Fila[]) => void }) {
  const uno = c.rotulo.toLowerCase().replace(/s$/, "");
  const mover = (i: number, a: number) => {
    const nueva = [...valor];
    [nueva[i], nueva[a]] = [nueva[a], nueva[i]];
    alCambiar(nueva);
  };
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{c.rotulo}</legend>
      <ol className="space-y-3">
        {valor.map((f, i) => (
          <li key={i} className="pnl-fila">
            <div className="pnl-fila__cab">
              <strong>{i + 1}</strong>
              <BotonIcono titulo={`Subir ${uno} ${i + 1}`} disabled={!i} onClick={() => mover(i, i - 1)}><ArrowUp size={16} /></BotonIcono>
              <BotonIcono titulo={`Bajar ${uno} ${i + 1}`} disabled={i === valor.length - 1} onClick={() => mover(i, i + 1)}><ArrowDown size={16} /></BotonIcono>
              <BotonIcono titulo={`Quitar ${uno} ${i + 1}`} color="text-red-600 hover:bg-red-100" onClick={() => alCambiar(valor.filter((_, x) => x !== i))}><X size={16} /></BotonIcono>
            </div>
            <div className="space-y-3">
              {c.campos!.map((s) => (
                <Control key={s.clave} campo={i ? { ...s, ayuda: undefined } : s} valor={f[s.clave]} alCambiar={(v) => alCambiar(valor.map((x, y) => (y === i ? { ...x, [s.clave]: v as string } : x)))} />
              ))}
            </div>
          </li>
        ))}
      </ol>
      {valor.length < (c.maximo ?? 20) && (
        <button type="button" onClick={() => alCambiar([...valor, Object.fromEntries(c.campos!.map((s) => [s.clave, s.opciones?.[0][0] ?? ""]))])} className="mt-3 inline-flex h-11 items-center gap-2 rounded-lg border border-border bg-white px-4 text-sm font-semibold text-foreground">
          <Plus size={16} /> {c.agregar}
        </button>
      )}
    </fieldset>
  );
}

function CampoRejilla({ campo: c, valor, alCambiar }: { campo: CampoBloque; valor: Rejilla; alCambiar: (v: Rejilla) => void }) {
  const ancho = Math.max(2, ...valor.map((f) => f.length));
  const filas = (valor.length ? valor : [[], []]).map((f) => Array.from({ length: ancho }, (_, i) => f[i] ?? ""));

  /** Lo copiado de Excel se reparte desde esa casilla, y la tabla crece lo que haga falta. Si estaba en blanco, queda del tamaño de lo pegado. */
  const pegar = (i: number, j: number) => (e: React.ClipboardEvent) => {
    const trozo = tablaPegada(e.clipboardData);
    if (!trozo) return;
    e.preventDefault();
    const enBlanco = !filas.flat().some((t) => t.trim());
    const alto = Math.max(enBlanco ? 2 : filas.length, i + trozo.length);
    const largo = Math.max(enBlanco ? 2 : ancho, j + Math.max(...trozo.map((f) => f.length)));
    alCambiar(Array.from({ length: alto }, (_, y) => Array.from({ length: largo }, (_, x) => trozo[y - i]?.[x - j]?.trim() ?? filas[y]?.[x] ?? "")));
  };

  return (
    <fieldset>
      <legend className="mb-1 text-sm font-medium">{c.rotulo}</legend>
      <div className="pnl-rejilla">
        <table>
          <tbody>
            {filas.map((f, i) => (
              <tr key={i}>
                {f.map((t, j) => (
                  <td key={j}>
                    <textarea rows={1} aria-label={i ? `Renglón ${i}, columna ${j + 1}` : `Título de la columna ${j + 1}`} value={t} onPaste={pegar(i, j)} onChange={(e) => alCambiar(filas.map((r, y) => r.map((x, z) => (y === i && z === j ? e.target.value : x))))} />
                  </td>
                ))}
                <th scope="row">{filas.length > 2 && <BotonIcono titulo={i ? `Quitar el renglón ${i}` : "Quitar los títulos"} onClick={() => alCambiar(filas.filter((_, y) => y !== i))}><X size={15} /></BotonIcono>}</th>
              </tr>
            ))}
            {ancho > 2 && (
              <tr>
                {filas[0].map((_, j) => (
                  <th key={j}><BotonIcono titulo={`Quitar la columna ${j + 1}`} onClick={() => alCambiar(filas.map((r) => r.filter((_, z) => z !== j)))}><X size={15} /></BotonIcono></th>
                ))}
                <th />
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" onClick={() => alCambiar([...filas, Array(ancho).fill("")])} className="inline-flex h-11 items-center gap-2 rounded-lg border border-border bg-white px-4 text-sm font-semibold text-foreground"><Plus size={16} /> Renglón</button>
        <button type="button" onClick={() => alCambiar(filas.map((f) => [...f, ""]))} className="inline-flex h-11 items-center gap-2 rounded-lg border border-border bg-white px-4 text-sm font-semibold text-foreground"><Plus size={16} /> Columna</button>
      </div>
      {c.ayuda && <p className="mt-2 text-sm text-muted-foreground">{c.ayuda}</p>}
    </fieldset>
  );
}

function CampoFoto({ campo: c, valor, alCambiar, alSubir }: { campo: CampoBloque; valor: string; alCambiar: (v: string) => void; alSubir?: (subiendo: boolean) => void }) {
  const [subiendo, setSubiendo] = React.useState(false);
  const subir = async (foto: File) => {
    setSubiendo(true);
    alSubir?.(true);
    try {
      alCambiar(await subirFoto(foto));
    } catch (error) {
      avisar(mensajeDe(error), "mal");
    } finally {
      setSubiendo(false);
      alSubir?.(false);
    }
  };
  return (
    <div>
      <Portada rotulo={c.rotulo} actual={valor || null} alElegir={(f) => void subir(f)} alQuitar={() => alCambiar("")} />
      {subiendo && <p role="status" className="mt-1 flex items-center gap-2 text-sm text-muted-foreground"><Loader2 size={15} className="animate-spin" /> Subiendo la foto…</p>}
    </div>
  );
}
