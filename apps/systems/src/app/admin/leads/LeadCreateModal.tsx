"use client";

import * as React from "react";
import { avisar } from "@voltac/core/dialogos";
import { CAMPO, Campo, Fallo, Nota, PieFormulario, Ventana } from "@voltac/core/piezas";
import { ETAPAS, PRIORIDADES, cerrada, etapaDe } from "@voltac/core/prospectos/etapas";
import { crearLead, type Respuesta } from "./actions";
import { ORIGENES, TIPOS } from "./comun";

const VACIO = { fullName: "", company: "", phone: "", email: "", projectType: "", source: "", stage: ETAPAS[0], priority: "Media", followUpDate: "", requirement: "", note: "" };

export default function LeadCreateModal({ alCerrar, alAbrir }: { alCerrar: () => void; alAbrir: (id: number) => void }) {
  const [f, setF] = React.useState(VACIO);
  const [guardando, setGuardando] = React.useState(false);
  const [r, setR] = React.useState<Respuesta>({});

  const pon = (campo: keyof typeof VACIO) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setF({ ...f, [campo]: e.target.value });
    if (r.error || r.repetido) setR({});
  };

  const guardar = async (aunqueSeRepita = false) => {
    setGuardando(true);
    const respuesta = await crearLead(f, aunqueSeRepita).catch(() => ({ error: "No hay conexión. Revisa el internet e intenta de nuevo." }) as Respuesta);
    setGuardando(false);
    if (!respuesta.id) return setR(respuesta);
    avisar(`${f.fullName.trim()} quedó en ${f.stage}.`);
    alAbrir(respuesta.id);
  };

  return (
    <Ventana titulo="Agregar lead" detalle="Para quien llega por otro medio: WhatsApp, un referido, una llamada." ancho="max-w-2xl" cambios={JSON.stringify(f) !== JSON.stringify(VACIO)} alCerrar={alCerrar}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void guardar();
        }}
      >
        <div className="pnl-hoja-cuerpo grid gap-4 p-6 md:grid-cols-2">
          <Campo rotulo="Nombre"><input required autoComplete="off" value={f.fullName} onChange={pon("fullName")} className={CAMPO} /></Campo>
          <Campo rotulo="Empresa"><input autoComplete="off" value={f.company} onChange={pon("company")} className={CAMPO} /></Campo>
          <Campo rotulo="Teléfono"><input type="tel" autoComplete="off" value={f.phone} onChange={pon("phone")} className={CAMPO} /></Campo>
          <Campo rotulo="Correo"><input type="email" autoComplete="off" value={f.email} onChange={pon("email")} className={CAMPO} /></Campo>
          <Campo rotulo="Qué necesita">
            <select value={f.projectType} onChange={pon("projectType")} className={CAMPO}>
              <option value="">Sin clasificar</option>
              {TIPOS.map((t) => <option key={t}>{t}</option>)}
            </select>
          </Campo>
          <Campo rotulo="Cómo llegó">
            <select value={f.source} onChange={pon("source")} className={CAMPO}>
              <option value="">Sin dato</option>
              {ORIGENES.map((o) => <option key={o}>{o}</option>)}
            </select>
          </Campo>
          <Campo rotulo="Etapa">
            <select value={f.stage} onChange={pon("stage")} className={CAMPO}>
              {ETAPAS.filter((e) => !cerrada(e)).map((e) => <option key={e}>{e}</option>)}
            </select>
          </Campo>
          <Campo rotulo="Prioridad">
            <select value={f.priority} onChange={pon("priority")} className={CAMPO}>
              {PRIORIDADES.map((p) => <option key={p}>{p}</option>)}
            </select>
          </Campo>
          <Campo rotulo="Qué pidió" className="md:col-span-2">
            <textarea rows={3} value={f.requirement} onChange={pon("requirement")} placeholder="Ej.: quiere saber quién tiene cada herramienta de su bodega" className={CAMPO} />
          </Campo>
          <Campo rotulo="Próximo seguimiento"><input type="date" value={f.followUpDate} onChange={pon("followUpDate")} className={CAMPO} /></Campo>
          <Campo rotulo="Nota para el historial"><input autoComplete="off" value={f.note} onChange={pon("note")} placeholder="Ej.: prefiere que lo llamen en la tarde" className={CAMPO} /></Campo>

          {r.repetido && (
            <div className="md:col-span-2">
              <Nota>
                <p>
                  Ya hay un lead con ese contacto: <b>{r.repetido.fullName}</b>, en «{etapaDe(r.repetido.stage)}».
                </p>
                <p className="mt-2 flex flex-wrap gap-x-5 gap-y-2 font-semibold text-primary">
                  <button type="button" onClick={() => alAbrir(r.repetido!.id)} className="underline underline-offset-4">Abrir esa ficha</button>
                  <button type="button" disabled={guardando} onClick={() => void guardar(true)} className="underline underline-offset-4">Es otra persona, guardarlo</button>
                </p>
              </Nota>
            </div>
          )}
          {r.error && <div className="md:col-span-2"><Fallo texto={r.error} /></div>}
        </div>
        <PieFormulario guardando={guardando} texto="Guardar lead" />
      </form>
    </Ventana>
  );
}
