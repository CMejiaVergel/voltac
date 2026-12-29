"use client";

import * as React from "react";
import { Copy, Pause, Pencil, Play, Square, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { avisar, confirmar } from "@voltac/core/dialogos";
import { verInstante } from "@voltac/core/fechas";
import { BotonIcono, Cargando, Cifras, Fallo, Ventana } from "@voltac/core/piezas";
import { cuantos } from "@voltac/core/texto";
import type { Campana, EstadoCampana } from "@/lib/correos/tipos";
import { cn } from "@/lib/utils";
import { borrarCampana, detalleCampana, detenerCampana, moverCampana, type Detalle } from "./actions";

const ESTADO: Record<EstadoCampana, [string, string]> = {
  borrador: ["Borrador", "border-gray-300 bg-gray-100 text-gray-800"],
  programada: ["Programado", "border-blue-200 bg-blue-50 text-blue-800"],
  enviando: ["Enviando", "border-amber-300 bg-amber-50 text-amber-900"],
  pausada: ["En pausa", "border-orange-300 bg-orange-50 text-orange-900"],
  enviada: ["Enviado", "border-green-200 bg-green-50 text-green-800"],
};

const cuando = (c: Campana) =>
  c.estado === "borrador" ? `Cambió el ${verInstante(c.actualizado_en, { day: "numeric", month: "short" })}` : c.estado === "programada" ? `Sale el ${verInstante(c.sale_en)}` : verInstante(c.sale_en);

export function Envios({ campanas, alNuevo, alAbrir, alCopiar }: { campanas: Campana[]; alNuevo: () => void; alAbrir: (c: Campana) => void; alCopiar: (c: Campana) => void }) {
  const [vista, setVista] = React.useState<Campana | null>(null);
  const router = useRouter();
  const saliendo = campanas.some((c) => c.estado === "enviando" || (c.estado === "programada" && c.sale_en && +new Date(`${c.sale_en.replace(" ", "T")}Z`) < Date.now() + 9e4));

  // Mientras algo está saliendo, la cuenta se actualiza sola.
  React.useEffect(() => {
    if (!saliendo) return;
    const t = window.setInterval(() => document.visibilityState === "visible" && router.refresh(), 8000);
    return () => window.clearInterval(t);
  }, [saliendo, router]);

  const mover = async (c: Campana, paso: "pausar" | "seguir" | "desprogramar", dice: string) => {
    const { error } = await moverCampana(c.id, paso);
    avisar(error ?? dice, error ? "mal" : "bien");
  };
  const detener = (c: Campana) =>
    confirmar({ titulo: "¿Detener este envío?", texto: `A ${cuantos(c.total - c.enviados - c.fallidos - c.omitidos, "persona", "personas")} todavía no le ha llegado, y ya no le va a llegar. Si solo quieres esperar, ponlo en pausa.`, aceptar: "Detener", peligro: true, hacer: async () => (await detenerCampana(c.id)).error });
  const borrar = (c: Campana) => confirmar({ titulo: `¿Borrar «${c.nombre}»?`, texto: c.estado === "programada" ? "Estaba programado y ya no va a salir." : "No se puede recuperar.", aceptar: "Borrar", peligro: true, hacer: async () => (await borrarCampana(c.id)).error });

  if (!campanas.length) {
    return (
      <div className="correos-vacio">
        <h2>Todavía no has enviado nada</h2>
        <p>Escribe un correo desde cero o parte de una plantilla. Antes de que salga lo ves como va a llegar y te mandas una prueba.</p>
        <button type="button" onClick={alNuevo} className="h-11 rounded-lg bg-primary px-6 text-sm font-semibold text-white">Escribir el primero</button>
      </div>
    );
  }

  return (
    <div className="pnl-marco overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
      <table className="pnl-tabla w-full text-left text-sm">
        <thead className="border-b border-border text-xs font-medium text-muted-foreground">
          <tr>
            <th className="p-4">Correo</th>
            <th className="p-4">Estado</th>
            <th className="p-4">Cuándo</th>
            <th className="p-4">Llegaron</th>
            <th className="p-4">Abrieron un enlace</th>
            <th className="p-4 text-right">Acciones</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {campanas.map((c) => {
            const editable = c.estado === "borrador" || c.estado === "programada";
            return (
              <tr key={c.id}>
                <td data-rol="titulo" className="p-4">
                  <button type="button" onClick={() => (editable ? alAbrir(c) : setVista(c))} className="text-left font-semibold text-foreground hover:underline">
                    {c.nombre}
                    {c.asunto && c.asunto !== c.nombre && <span className="block text-sm font-normal text-muted-foreground">{c.asunto}</span>}
                  </button>
                </td>
                <td data-rol="estado" className="p-4"><span className={cn("whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium", ESTADO[c.estado][1])}>{ESTADO[c.estado][0]}</span></td>
                <td data-rol="clave" className="p-4 text-muted-foreground">{cuando(c)}</td>
                <td data-t="Llegaron" className="p-4 tabular-nums">{editable ? "—" : `${c.enviados} de ${c.total}`}{c.fallidos > 0 && <span className="block whitespace-nowrap text-red-700">{c.fallidos} no {c.fallidos === 1 ? "llegó" : "llegaron"}</span>}</td>
                <td data-t="Abrieron un enlace" className="p-4 tabular-nums">{editable ? "—" : c.clics}</td>
                <td data-rol="acciones" className="p-4">
                  <div className="flex items-center justify-end gap-1.5">
                    {c.estado === "enviando" && <BotonIcono titulo={`Pausar ${c.nombre}`} onClick={() => void mover(c, "pausar", "En pausa.")}><Pause size={16} /></BotonIcono>}
                    {c.estado === "pausada" && <BotonIcono titulo={`Seguir enviando ${c.nombre}`} onClick={() => void mover(c, "seguir", "Sigue saliendo.")}><Play size={16} /></BotonIcono>}
                    {(c.estado === "enviando" || c.estado === "pausada") && <BotonIcono titulo={`Detener ${c.nombre}`} color="text-red-600 hover:bg-red-100" onClick={() => void detener(c)}><Square size={16} /></BotonIcono>}
                    {c.estado === "programada" && <button type="button" onClick={() => void mover(c, "desprogramar", "Volvió a borrador.")} className="mr-1 min-h-9 whitespace-nowrap rounded-lg border border-border px-3 text-sm font-semibold text-primary hover:bg-secondary/5">No enviar</button>}
                    {editable && <BotonIcono titulo={`Editar ${c.nombre}`} onClick={() => alAbrir(c)}><Pencil size={16} /></BotonIcono>}
                    <BotonIcono titulo={`Copiar ${c.nombre}`} onClick={() => alCopiar(c)}><Copy size={16} /></BotonIcono>
                    {editable && <BotonIcono titulo={`Borrar ${c.nombre}`} color="text-red-600 hover:bg-red-100" onClick={() => void borrar(c)}><Trash2 size={16} /></BotonIcono>}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {vista && <Resultado c={campanas.find((x) => x.id === vista.id) ?? vista} alCerrar={() => setVista(null)} />}
    </div>
  );
}

const DICE: Record<string, string> = { enviado: "Le llegó", fallido: "No llegó", pendiente: "En la fila", enviando: "Saliendo", omitido: "No se le envió" };

function Resultado({ c, alCerrar }: { c: Campana; alCerrar: () => void }) {
  const [filas, setFilas] = React.useState<Detalle[] | null>(null);
  const [error, setError] = React.useState("");
  React.useEffect(() => {
    let vivo = true;
    void detalleCampana(c.id).then((r) => vivo && (r.filas ? setFilas(r.filas) : setError(r.error ?? "No se pudo leer.")), () => vivo && setError("No hay conexión."));
    return () => void (vivo = false);
  }, [c.id, c.enviados]);
  const de = (n: number) => (c.enviados ? `${Math.round((n / c.enviados) * 100)} % de los que llegaron` : undefined);

  return (
    <Ventana titulo={c.nombre} detalle={`${ESTADO[c.estado][0]} · ${verInstante(c.sale_en)}`} alCerrar={alCerrar}>
      <div className="space-y-6 p-6">
        <Cifras datos={[{ rotulo: "Les llegó", valor: `${c.enviados} de ${c.total}` }, { rotulo: "Abrieron un enlace", valor: c.clics, nota: de(c.clics) }, { rotulo: "No llegaron", valor: c.fallidos }, { rotulo: "Se dieron de baja", valor: c.bajas, nota: "En los 7 días siguientes" }]} />
        {error ? <Fallo texto={error} /> : !filas ? <Cargando /> : !filas.length ? <p className="text-sm text-muted-foreground">No había a quién enviarle con esas etiquetas.</p> : (
          <ul className="correos-detalle">
            {filas.map((f, i) => (
              <li key={i}>
                <span className="min-w-0"><strong>{f.nombre || f.email}</strong>{f.nombre && <span className="block break-all text-muted-foreground">{f.email}</span>}{f.error && <span className="block text-red-700">{f.error}</span>}</span>
                <span className="shrink-0 text-right">{DICE[f.estado] ?? f.estado}{f.clic_en && <span className="block font-semibold text-green-800">Abrió un enlace</span>}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Ventana>
  );
}
