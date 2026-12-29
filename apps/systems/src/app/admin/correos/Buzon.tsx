"use client";

import * as React from "react";
import { avisar, confirmar, mensajeDe } from "@voltac/core/dialogos";
import { CAMPO, Campo, Cifras, Fallo, PieFormulario } from "@voltac/core/piezas";
import type { Ajustes } from "@/lib/correos/tipos";
import { desconectar, guardarAjustes } from "./actions";

export function Buzon({ ajustes: a }: { ajustes: Ajustes }) {
  const [d, setD] = React.useState({ remitente: a.remitente, correo: a.correo, responder: a.responder, servidor: a.servidor, puerto: a.puerto, por_dia: a.por_dia });
  const [clave, setClave] = React.useState("");
  const [guardando, setGuardando] = React.useState(false);
  const [error, setError] = React.useState("");
  const pon = (x: Partial<typeof d>) => setD({ ...d, ...x });

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    setError("");
    try {
      const r = await guardarAjustes(d, clave);
      if (r.error) throw new Error(r.error);
      setClave("");
      avisar("El buzón respondió bien. Ya puede enviar.");
    } catch (x) {
      setError(mensajeDe(x));
    }
    setGuardando(false);
  };

  return (
    <div className="space-y-6">
      {a.problema && <Fallo texto={a.problema} />}
      <Cifras datos={[
        { rotulo: "Buzón", valor: a.conectado ? "Conectado" : "Sin conectar", nota: a.conectado ? a.correo : undefined },
        { rotulo: "Enviados en 24 horas", valor: `${a.hoy} de ${a.por_dia}` },
        { rotulo: "Esperando salir", valor: a.enCola },
      ]} />
      <form onSubmit={(e) => void guardar(e)} className="overflow-hidden rounded-2xl border border-border bg-white">
        <div className="grid gap-x-8 gap-y-5 p-6 md:grid-cols-2">
          <div>
            <Campo rotulo="Correo desde el que se envía"><input type="email" value={d.correo} onChange={(e) => pon({ correo: e.target.value })} placeholder="novedades@voltac.com.co" autoCapitalize="none" className={CAMPO} /></Campo>
            <p className="mt-1 text-sm text-muted-foreground">Un buzón que exista en Hostinger, con el dominio voltac.com.co.</p>
          </div>
          <div>
            <Campo rotulo="Contraseña de ese correo"><input type="password" value={clave} onChange={(e) => setClave(e.target.value)} autoComplete="new-password" placeholder={a.tieneClave ? "Guardada. Escríbela solo para cambiarla." : ""} className={CAMPO} /></Campo>
            <p className="mt-1 text-sm text-muted-foreground">Se guarda cifrada en el servidor y no se vuelve a mostrar.</p>
          </div>
          <Campo rotulo="Nombre que ve quien lo recibe"><input value={d.remitente} onChange={(e) => pon({ remitente: e.target.value })} maxLength={60} className={CAMPO} /></Campo>
          <div>
            <Campo rotulo="Dónde llegan las respuestas"><input type="email" value={d.responder} onChange={(e) => pon({ responder: e.target.value })} placeholder="Vacío: al mismo correo" autoCapitalize="none" className={CAMPO} /></Campo>
          </div>
          <div>
            <Campo rotulo="Máximo de correos al día"><input type="number" inputMode="numeric" min={1} max={20000} value={d.por_dia} onChange={(e) => pon({ por_dia: Number(e.target.value) })} className={CAMPO} /></Campo>
            <p className="mt-1 text-sm text-muted-foreground">Hostinger permite 1.000 al día por buzón en Business Starter, 3.000 en Standard y Premium, y 100 en los planes de prueba o gratis. Lo que no quepa hoy sale mañana.</p>
          </div>
          <div className="grid grid-cols-[1fr_7rem] gap-4 self-start">
            <Campo rotulo="Servidor"><input value={d.servidor} onChange={(e) => pon({ servidor: e.target.value })} autoCapitalize="none" spellCheck={false} className={CAMPO} /></Campo>
            <Campo rotulo="Puerto"><input type="number" value={d.puerto} onChange={(e) => pon({ puerto: Number(e.target.value) })} className={CAMPO} /></Campo>
          </div>
        </div>
        <PieFormulario
          guardando={guardando}
          texto={guardando ? "Probando…" : a.conectado ? "Probar y guardar" : "Conectar"}
          error={error}
          extra={a.conectado && (
            <button type="button" onClick={() => void confirmar({ titulo: "¿Desconectar el buzón?", texto: "Lo programado no sale hasta que lo conectes de nuevo. Se borra la contraseña guardada.", aceptar: "Desconectar", peligro: true, hacer: async () => (await desconectar()).error })} className="rounded-lg border border-border bg-white px-6 py-2 text-sm font-medium text-foreground">Desconectar</button>
          )}
        />
      </form>
    </div>
  );
}
