"use client";

import * as React from "react";
import { mensajeDe } from "../../dialogos";
import { verInstante } from "../../fechas";
import { pedir } from "../../pedir";
import { Cargando, Fallo } from "../../piezas";
import { cn } from "../../utils";
import type { Actividad as Fila } from "../index";

/** Cómo se dice cada cosa que queda en el registro. */
const DICHO: Record<string, string> = {
  acceso: "Entró al panel",
  acceso_fallido: "No pudo entrar: usuario o contraseña mal",
  acceso_marca_incorrecta: "Quiso entrar al panel de otra marca",
  usuario_creado: "Creó una cuenta",
  usuario_cambiado: "Cambió una cuenta",
  usuario_activado: "Activó una cuenta",
  usuario_desactivado: "Desactivó una cuenta",
  password_restablecida: "Le puso contraseña nueva a una cuenta",
  password_cambiada: "Cambió su contraseña",
  doble_paso_activado: "Activó la verificación en dos pasos",
  doble_paso_quitado: "Quitó la verificación en dos pasos",
  codigo_fallido: "Escribió mal el código de verificación",
  leads_archivados: "Pasó leads a la papelera",
  leads_eliminados_definitivamente: "Borró leads para siempre",
  ver_papelera: "Abrió la papelera",
  cliente_creado: "Creó un cliente",
  cliente_desactivado: "Desactivó un cliente",
  proveedor_desactivado: "Desactivó un proveedor",
  clientes_importados: "Trajo clientes de Excel",
  proveedors_importados: "Trajo proveedores de Excel",
  cotizacion_creada: "Creó una cotización",
  cotizacion_estado: "Cambió el estado de una cotización",
  cotizacion_anulada: "Anuló una cotización",
  factura_creada: "Creó una factura",
  factura_estado: "Cambió el estado de una factura",
  factura_anulada: "Anuló una factura",
  pago_registrado: "Registró un pago",
  pago_quitado: "Quitó un pago",
  movimiento_creado: "Registró un movimiento",
  movimiento_cambiado: "Cambió un movimiento",
  movimiento_anulado: "Anuló un movimiento",
  proyecto_publicado: "Publicó un proyecto",
  proyecto_ocultado: "Quitó un proyecto de la página",
  proyecto_eliminado: "Borró un proyecto",
  noticia_publicada: "Publicó en el blog",
  noticia_programada: "Programó una publicación del blog",
  noticia_borrador: "Pasó una publicación del blog a borrador",
  noticia_eliminada: "Borró una publicación del blog",
  noticias_eliminadas: "Borró publicaciones del blog",
  actividad_creada: "Agregó una pieza de contenido",
  actividad_borrada: "Borró una pieza de contenido",
  conversacion_whatsapp_borrada: "Borró una conversación de WhatsApp",
  whatsapp_linea_desvinculada: "Desvinculó la línea de WhatsApp",
  clave_agente_reuniones: "Cambió la clave del asistente de reuniones",
};

const MALAS = /_rechazada$|^acceso_(fallido|marca_incorrecta)$/;

function decir(accion: string): string {
  const base = accion.replace(/_rechazada$/, "");
  const dicho = DICHO[base] ?? base.replace(/_/g, " ").replace(/^./, (l) => l.toUpperCase());
  return base === accion ? dicho : `${dicho}: contraseña equivocada, no se hizo`;
}

const DE_A_CUANTAS = 60;

/** Quién hizo qué y cuándo. */
export function Actividad({ personas }: { personas: string[] }) {
  const [quien, setQuien] = React.useState("");
  const [filas, setFilas] = React.useState<Fila[] | null>(null);
  const [mas, setMas] = React.useState(false);
  const [fallo, setFallo] = React.useState("");

  const traer = React.useCallback(async (usuario: string, antes = 0) => {
    setFallo("");
    try {
      const nuevas = await pedir<Fila[]>(`/api/usuarios?ver=actividad&usuario=${encodeURIComponent(usuario)}&antes=${antes}`);
      setMas(nuevas.length === DE_A_CUANTAS);
      setFilas((f) => (antes ? [...(f ?? []), ...nuevas] : nuevas));
    } catch (e) {
      setFallo(mensajeDe(e));
    }
  }, []);
  React.useEffect(() => void traer(quien), [traer, quien]);

  return (
    <div className="space-y-4">
      <select aria-label="Ver la actividad de" value={quien} onChange={(e) => setQuien(e.target.value)} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground sm:w-auto">
        <option value="">Todas las personas</option>
        {personas.map((p) => <option key={p}>{p}</option>)}
      </select>

      {fallo && <Fallo texto={fallo} reintentar={() => void traer(quien)} />}
      {!filas ? (
        !fallo && <Cargando />
      ) : (
        <div className="pnl-marco overflow-hidden rounded-xl border border-border bg-card shadow-sm">
          <table className="pnl-tabla w-full text-sm">
            <thead className="text-left text-xs font-medium text-muted-foreground">
              <tr>
                <th className="px-6 py-3">Qué pasó</th>
                <th className="px-6 py-3">Quién</th>
                <th className="px-6 py-3">Cuándo</th>
              </tr>
            </thead>
            <tbody>
              {filas.length === 0 && <tr><td colSpan={3} className="px-6 py-12 text-center text-muted-foreground">Todavía no hay nada registrado.</td></tr>}
              {filas.map((a) => (
                <tr key={a.id} className="border-t border-border">
                  <td data-rol="titulo" className="px-6 py-3">
                    <span className={cn(MALAS.test(a.accion) && "text-orange-700")}>{decir(a.accion)}</span>
                    {a.detalle && <span className="block text-sm font-normal text-muted-foreground">{a.detalle}</span>}
                  </td>
                  <td data-rol="estado" className="px-6 py-3">{a.usuario || "Sin nombre"}</td>
                  <td data-rol="clave" className="px-6 py-3">
                    {verInstante(a.at)}
                    {(a.vertical || a.ip) && <span className="block text-xs">{[a.vertical && a.vertical !== "systems" ? a.vertical : "", a.ip].filter(Boolean).join(" · ")}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {mas && (
        <button type="button" onClick={() => void traer(quien, filas![filas!.length - 1].id)} className="w-full rounded-lg border border-border px-4 py-3 text-sm font-semibold text-foreground hover:bg-secondary/5">
          Ver lo anterior
        </button>
      )}
    </div>
  );
}
