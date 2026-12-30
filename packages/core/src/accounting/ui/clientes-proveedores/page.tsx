"use client";

import * as React from "react";
import { Building, Download, Edit, Loader2, Plus, RotateCcw, Trash2, Upload, User } from "lucide-react";
import { avisar, confirmar, mensajeDe } from "../../../dialogos";
import { cn } from "../../../utils";
import { dinero } from "../../comun";
import { pedir } from "../../../pedir";
import { BotonIcono, Buscador, Fallo, contiene } from "../../../piezas";
import { FichaTercero } from "./components/FichaTercero";
import { SoltarArchivo } from "../SoltarArchivo";
import { subirRut, type RutLeido } from "./components/rut";
import { ThirdPartyModal, type Ficha } from "./components/ThirdPartyModal";

type Tercero = Ficha & { saldos: { currency: string; balance: number }[] };

const verSaldo = (t: Tercero) => t.saldos.map((s) => dinero(s.balance, s.currency)).join(" + ");

export default function ClientesProveedoresPage() {
  const [proveedor, setProveedor] = React.useState(false);
  const [lista, setLista] = React.useState<Tercero[] | null>(null);
  const [fallo, setFallo] = React.useState("");
  const [busca, setBusca] = React.useState("");
  const [cuales, setCuales] = React.useState("activos");
  const [viendo, setViendo] = React.useState<number | null>(null);
  const [editando, setEditando] = React.useState<{ ficha?: Ficha; leido?: RutLeido } | null>(null);
  const [leyendo, setLeyendo] = React.useState(false);
  const [ocupado, setOcupado] = React.useState(false);
  const archivo = React.useRef<HTMLInputElement>(null);
  const ruta = `/api/accounting/${proveedor ? "suppliers" : "clients"}`;
  const uno = proveedor ? "proveedor" : "cliente";

  const cargar = React.useCallback(async () => {
    setFallo("");
    try {
      setLista(await pedir<Tercero[]>(ruta));
    } catch (e) {
      setFallo(mensajeDe(e));
    }
  }, [ruta]);
  React.useEffect(() => void cargar(), [cargar]);

  /* Desde el resumen y los informes se llega a la ficha de un cliente. */
  React.useEffect(() => {
    const donde = new URLSearchParams(window.location.search);
    const suyo = Number(donde.get("proveedor"));
    const id = suyo || Number(donde.get("cliente"));
    if (!id) return;
    if (suyo) setProveedor(true);
    setViendo(id);
    window.history.replaceState(null, "", window.location.pathname);
  }, []);

  const cambiarDe = (p: boolean) => {
    if (p === proveedor) return;
    setLista(null);
    setProveedor(p);
    setBusca("");
    setCuales("activos");
  };

  const desactivar = (t: Tercero) =>
    confirmar({
      titulo: `¿Desactivar a ${t.name}?`,
      texto: `${t.saldos.length ? `Tiene ${verSaldo(t)} por ${proveedor ? "pagar" : "cobrar"}. ` : ""}Deja de salir al crear documentos. Los que ya tiene no se borran, y puedes activarlo otra vez cuando quieras.`,
      aceptar: "Desactivar",
      peligro: true,
      hacer: async () => {
        await pedir(`${ruta}/${t.id}`, { metodo: "DELETE" });
        avisar(`${t.name} quedó inactivo.`);
        await cargar();
      },
    });

  const activar = async (t: Tercero) => {
    setOcupado(true);
    try {
      await pedir(`${ruta}/${t.id}`, { metodo: "PUT", datos: { is_active: true } });
      avisar(`${t.name} está activo otra vez.`);
      await cargar();
    } catch (e) {
      avisar(mensajeDe(e), "mal");
    } finally {
      setOcupado(false);
    }
  };

  const traerRut = async (archivo: File) => {
    setLeyendo(true);
    try {
      const leido = await subirRut(archivo);
      const suyo = proveedor ? leido.proveedor : leido.cliente;
      if (suyo) {
        avisar(`${suyo.name} ya está en la lista. Para actualizarlo, ábrelo y edítalo con ese RUT.`);
        setViendo(suyo.id);
      } else setEditando({ leido });
    } catch (e) {
      avisar(mensajeDe(e), "mal");
    } finally {
      setLeyendo(false);
    }
  };

  const importar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const elegido = e.target.files?.[0];
    e.target.value = "";
    if (!elegido) return;
    setOcupado(true);
    const formulario = new FormData();
    formulario.append("file", elegido);
    try {
      const r = await pedir(ruta, { metodo: "POST", archivo: formulario });
      const resto = [
        r.repetidos && `${r.repetidos} ya ${r.repetidos === 1 ? "estaba" : "estaban"}`,
        r.incompletos && `${r.incompletos} sin nombre o con el correo mal escrito`,
      ].filter(Boolean);
      avisar(`${r.nuevos} ${r.nuevos === 1 ? "nuevo" : "nuevos"}${resto.length ? `; ${resto.join(" y ")}` : ""}.`, r.nuevos || !r.incompletos ? "bien" : "mal");
      await cargar();
    } catch (error) {
      avisar(mensajeDe(error), "mal");
    } finally {
      setOcupado(false);
    }
  };

  const hallados = (lista ?? []).filter(
    (t) =>
      contiene(busca, t.name, t.document_number, t.email, t.phone, t.category) &&
      (cuales === "inactivos" ? !t.is_active : t.is_active && (cuales !== "saldo" || t.saldos.length > 0)),
  );

  return (
    <div className="space-y-6">
      <input ref={archivo} type="file" accept=".xlsx,.csv" className="hidden" aria-label="Lista en Excel o CSV" onChange={(e) => void importar(e)} />

      <div className="pnl-encabezado flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold text-secondary">Clientes y proveedores</h2>
          <p className="mt-1 text-sm text-muted-foreground">A quién le vendes, a quién le compras y cómo va cada cuenta.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => archivo.current?.click()} disabled={ocupado} title="Excel o CSV con los títulos Nombre, Documento, Correo, Teléfono…" className="flex items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-secondary/5 disabled:opacity-60">
            {ocupado ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />} Importar
          </button>
          <a href={`/api/accounting/export?entity=${proveedor ? "suppliers" : "clients"}`} download className="flex items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-secondary/5">
            <Download size={16} /> Exportar
          </a>
          <button type="button" onClick={() => setEditando({})} className="flex items-center gap-2 rounded-lg bg-primary px-4 py-1.5 text-sm font-medium text-white transition-colors hover:bg-primary/90">
            <Plus size={16} /> Nuevo {uno}
          </button>
        </div>
      </div>

      <div className="pnl-segmentos flex border-b border-border">
        {([[false, "Clientes", User], [true, "Proveedores", Building]] as const).map(([p, texto, Icono]) => (
          <button key={texto} type="button" aria-pressed={proveedor === p} onClick={() => cambiarDe(p)} className={cn("relative flex items-center gap-2 px-4 py-3 text-sm font-medium transition-colors", proveedor === p ? "text-primary" : "text-muted-foreground hover:text-foreground")}>
            <Icono size={16} /> {texto}
            {proveedor === p && <span className="absolute bottom-0 left-0 h-0.5 w-full rounded-t-full bg-primary" />}
          </button>
        ))}
      </div>

      <p className="text-sm text-muted-foreground">
        {proveedor ? "A quien le compras: sus facturas son las que recibes y te toca pagar." : "A quien le vendes: le haces cotizaciones y facturas, y te paga."} Si una empresa te compra y te vende, va en las dos listas.
      </p>
      <SoltarArchivo titulo={`Crear ${uno} con su RUT`} pista="Suelta el PDF aquí o tócalo para elegirlo: lee el NIT, los datos y qué impuestos le tocan." acepta="application/pdf,.pdf" ocupado={leyendo} alElegir={(f) => void traerRut(f)} />

      <div className="flex flex-col gap-3 sm:flex-row">
        <Buscador valor={busca} alCambiar={setBusca} pista="Buscar por nombre, documento, correo o teléfono" />
        <select aria-label="Filtrar" value={cuales} onChange={(e) => setCuales(e.target.value)} className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground">
          <option value="activos">Activos</option>
          <option value="saldo">{proveedor ? "Con saldo por pagar" : "Con saldo por cobrar"}</option>
          <option value="inactivos">Inactivos</option>
        </select>
      </div>

      {fallo && <Fallo texto={fallo} reintentar={() => void cargar()} />}

      <div className="pnl-marco overflow-hidden rounded-xl border border-border bg-background shadow-sm">
        <table className="pnl-tabla w-full text-left text-sm">
          <thead className="border-b border-border bg-secondary/5 text-xs font-medium text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Nombre</th>
              <th className="px-4 py-3">Documento</th>
              <th className="px-4 py-3">Contacto</th>
              {proveedor && <th className="px-4 py-3">Qué te vende</th>}
              <th className="px-4 py-3 text-right">{proveedor ? "Por pagar" : "Por cobrar"}</th>
              <th className="px-4 py-3 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {!lista ? (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-muted-foreground">{fallo ? "—" : "Cargando…"}</td></tr>
            ) : (
              hallados.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-6 text-center text-muted-foreground">{busca || cuales !== "activos" ? `Ningún ${uno} coincide.` : `Todavía no hay ${proveedor ? "proveedores" : "clientes"}.`}</td></tr>
              )
            )}
            {hallados.map((t) => (
              <tr key={t.id} className="border-b border-border transition-colors hover:bg-secondary/5">
                <td data-rol="titulo" className="px-4 py-3">
                  <button type="button" onClick={() => setViendo(t.id)} className="text-left font-semibold text-foreground underline decoration-border underline-offset-4 hover:decoration-current">{t.name}</button>
                </td>
                <td data-rol="clave" className="whitespace-nowrap px-4 py-3 text-muted-foreground">{t.document_number ? `${t.document_type || "NIT"} ${t.document_number}${t.dv ? `-${t.dv}` : ""}` : "Sin documento"}</td>
                <td data-rol="ancho" className="px-4 py-3">
                  {t.email && <a href={`mailto:${t.email}`} className="block break-words text-foreground hover:underline">{t.email}</a>}
                  {t.phone && <a href={`tel:${t.phone.replace(/[^+\d]/g, "")}`} className="text-xs text-muted-foreground hover:underline">{t.phone}</a>}
                  {!t.email && !t.phone && <span className="text-muted-foreground">Sin datos de contacto</span>}
                </td>
                {proveedor && <td data-t="Qué te vende" className="px-4 py-3 text-muted-foreground">{t.category || "—"}</td>}
                <td data-t={proveedor ? "Por pagar" : "Por cobrar"} className="whitespace-nowrap px-4 py-3 text-right font-semibold text-foreground">{verSaldo(t) || "—"}</td>
                <td data-rol="acciones" className="px-4 py-3 text-right">
                  <div className="flex items-center justify-end gap-1.5">
                    <BotonIcono titulo={`Editar ${t.name}`} onClick={() => setEditando({ ficha: t })}><Edit size={15} /></BotonIcono>
                    {t.is_active ? (
                      <BotonIcono titulo={`Desactivar ${t.name}`} color="text-destructive hover:bg-destructive/10" onClick={() => void desactivar(t)}><Trash2 size={15} /></BotonIcono>
                    ) : (
                      <BotonIcono titulo={`Activar ${t.name}`} color="text-green-600 hover:bg-green-100" disabled={ocupado} onClick={() => void activar(t)}><RotateCcw size={15} /></BotonIcono>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {viendo && !editando && (
        <FichaTercero id={viendo} proveedor={proveedor} alCerrar={() => setViendo(null)} alEditar={(ficha) => setEditando({ ficha })} />
      )}
      {editando && (
        <ThirdPartyModal proveedor={proveedor} ficha={editando.ficha} leido={editando.leido} alCerrar={() => setEditando(null)} alGuardar={() => void cargar()} />
      )}
    </div>
  );
}
