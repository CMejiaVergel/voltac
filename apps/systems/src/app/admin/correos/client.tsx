"use client";

import * as React from "react";
import { FileText, Plus, Send, Settings, Users } from "lucide-react";
import { Fallo, Nota } from "@voltac/core/piezas";
import type { Ajustes, Campana, Contacto, Correo, Plantilla } from "@/lib/correos/tipos";
import { CORREO_VACIO } from "@/lib/correos/tipos";
import { Buzon } from "./Buzon";
import { Contactos } from "./Contactos";
import { Editor, type Abierto, type ArticuloCorto } from "./Editor";
import { Envios } from "./Envios";
import { Plantillas } from "./Plantillas";
import "@/components/panel/editor.css";
import "./correos.css";

const PARTES = [
  { clave: "envios", nombre: "Envíos", icono: Send },
  { clave: "contactos", nombre: "Contactos", icono: Users },
  { clave: "plantillas", nombre: "Plantillas", icono: FileText },
  { clave: "ajustes", nombre: "Ajustes", icono: Settings },
] as const;
type Parte = (typeof PARTES)[number]["clave"];

export function CorreosClient(d: { ajustes: Ajustes; contactos: Contacto[]; plantillas: Plantilla[]; campanas: Campana[]; articulos: ArticuloCorto[] }) {
  const [parte, setParte] = React.useState<Parte>("envios");
  const [abierto, setAbierto] = React.useState<Abierto | null>(null);
  const pasarA = (p: Parte) => {
    setParte(p);
    window.scrollTo({ top: 0 });
  };

  const nuevoEnvio = (c: Correo = CORREO_VACIO, nombre = "") => setAbierto({ clase: "envio", id: null, nombre, correo: soloCorreo(c), etiquetas: [], cuando: "" });
  const pideBuzon = !d.ajustes.conectado && !d.ajustes.problema;

  return (
    <div className="flex h-full flex-col space-y-6">
      <div className="pnl-cartel flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-secondary">Correos masivos</h1>
          <p className="text-secondary/60">Quién dejó su correo, qué se le escribe y cuándo sale.</p>
        </div>
        <button type="button" onClick={() => nuevoEnvio()} className="inline-flex h-11 shrink-0 items-center gap-2 rounded-lg bg-primary px-6 text-sm font-semibold text-white">
          <Plus size={18} /> Nuevo envío
        </button>
      </div>

      <div className="pnl-pestanas">
        <nav aria-label="Partes de Correos">
          {PARTES.map(({ clave, nombre, icono: Icono }) => (
            <button key={clave} type="button" aria-current={parte === clave ? "page" : undefined} onClick={() => pasarA(clave)} className="flex items-center">
              <Icono size={18} /> {nombre}
            </button>
          ))}
        </nav>
      </div>

      {parte !== "ajustes" && d.ajustes.problema && <Fallo texto={d.ajustes.problema} />}
      {parte !== "ajustes" && pideBuzon && (
        <Nota>
          <strong>Falta conectar el servicio de correo.</strong> Mientras tanto, quien pide la tabla ISA 5.1 deja su correo y la descarga ahí mismo en la página.{" "}
          <button type="button" className="font-semibold underline underline-offset-4" onClick={() => pasarA("ajustes")}>Conectarlo ahora</button>
        </Nota>
      )}

      {parte === "envios" && (
        <Envios
          campanas={d.campanas}
          alNuevo={() => nuevoEnvio()}
          alAbrir={(c) => setAbierto({ clase: "envio", id: c.id, nombre: c.nombre, correo: soloCorreo(c), etiquetas: c.etiquetas, cuando: c.estado === "programada" && c.sale_en ? aLocal(c.sale_en) : "" })}
          alCopiar={(c) => setAbierto({ clase: "envio", id: null, nombre: `${c.nombre} (copia)`, correo: soloCorreo(c), etiquetas: c.etiquetas, cuando: "" })}
        />
      )}
      {parte === "contactos" && <Contactos contactos={d.contactos} />}
      {parte === "plantillas" && (
        <Plantillas
          plantillas={d.plantillas}
          alAbrir={(p) => setAbierto(p ? { clase: "plantilla", id: p.id, nombre: p.nombre, correo: soloCorreo(p), recurso: p.recurso } : { clase: "plantilla", id: null, nombre: "", correo: CORREO_VACIO, recurso: null })}
          alUsar={(p) => nuevoEnvio(p, p.nombre)}
        />
      )}
      {parte === "ajustes" && <Buzon key={JSON.stringify(d.ajustes)} ajustes={d.ajustes} />}

      {abierto && <Editor key={`${abierto.clase}-${abierto.id}`} abierto={abierto} plantillas={d.plantillas} contactos={d.contactos} articulos={d.articulos} ajustes={d.ajustes} alCerrar={() => setAbierto(null)} alAjustes={() => { setAbierto(null); pasarA("ajustes"); }} />}
    </div>
  );
}

const soloCorreo = ({ asunto, previo, titular, tono, bloques }: Correo): Correo => ({ asunto, previo, titular, tono, bloques });

/** «2026-12-30 14:00:00» universal → «2026-12-30T09:00», como lo pide el calendario del navegador, en hora de Colombia. */
const aLocal = (u: string) => new Date(+new Date(`${u.replace(" ", "T")}Z`) - 5 * 36e5).toISOString().slice(0, 16);
