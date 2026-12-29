"use client";

import * as React from "react";
import { Download, Pencil, Trash2, UserPlus } from "lucide-react";
import { avisar, confirmar, confirmarConClave } from "@voltac/core/dialogos";
import { hoy, instante, verInstante } from "@voltac/core/fechas";
import { BotonIcono, Buscador, CAMPO, Campo, Cifras, PieFormulario, Ventana, contiene } from "@voltac/core/piezas";
import { cuantos } from "@voltac/core/texto";
import { esCorreo, limpiarCorreo, type Contacto, type EstadoContacto } from "@/lib/correos/tipos";
import { cn } from "@/lib/utils";
import { agregarContactos, borrarContactos, darDeBaja, guardarContacto } from "./actions";
import { Etiquetas } from "./Etiquetas";

const ESTADO: Record<EstadoContacto, [string, string]> = {
  activo: ["Recibe correos", "border-green-200 bg-green-50 text-green-800"],
  baja: ["Se dio de baja", "border-gray-300 bg-gray-100 text-gray-800"],
  rebotado: ["No existe", "border-red-200 bg-red-50 text-red-700"],
};
const POR_VEZ = 100;

export const etiquetasEn = (c: Contacto[]) => [...new Set(c.flatMap((x) => x.etiquetas))].sort((a, b) => a.localeCompare(b, "es"));

export function Contactos({ contactos }: { contactos: Contacto[] }) {
  const [busca, setBusca] = React.useState("");
  const [estado, setEstado] = React.useState<"" | EstadoContacto>("");
  const [etiqueta, setEtiqueta] = React.useState("");
  const [marcados, setMarcados] = React.useState<number[]>([]);
  const [cuantosVer, setCuantosVer] = React.useState(POR_VEZ);
  const [abrir, setAbrir] = React.useState<Contacto | "nuevos" | null>(null);

  const etiquetas = etiquetasEn(contactos);
  const hallados = contactos.filter((c) => (!estado || c.estado === estado) && (!etiqueta || c.etiquetas.includes(etiqueta)) && contiene(busca, c.email, c.nombre, c.empresa));
  const elegidos = hallados.filter((c) => marcados.includes(c.id));
  const mes = Date.now() - 30 * 864e5;

  const baja = (cuales: Contacto[]) =>
    confirmar({ titulo: `¿Dejar de escribirle a ${cuantos(cuales.length, "contacto", "contactos")}?`, texto: "No reciben más novedades. Se quedan en la lista para que nadie los vuelva a sumar por error.", aceptar: "Dar de baja", peligro: true, hacer: async () => {
      const { error } = await darDeBaja(cuales.map((c) => c.id));
      if (error) return error;
      setMarcados([]);
      avisar("Listo.");
    } });
  const borrar = (cuales: Contacto[]) =>
    confirmarConClave({ titulo: `¿Borrar ${cuantos(cuales.length, "contacto", "contactos")}?`, texto: "Se borran sus datos y la prueba de que dieron permiso. Úsalo cuando alguien pida que lo elimines. Si solo no quiere más correos, dalo de baja.", aceptar: "Borrar para siempre", hacer: async (clave) => {
      const { error } = await borrarContactos(cuales.map((c) => c.id), clave);
      if (error) return error;
      setMarcados([]);
      avisar("Borrado.");
    } });

  return (
    <div className="space-y-6">
      <Cifras datos={[
        { rotulo: "Se les puede escribir", valor: contactos.filter((c) => c.estado === "activo").length },
        { rotulo: "Nuevos en 30 días", valor: contactos.filter((c) => +(instante(c.creado_en) ?? 0) > mes).length },
        { rotulo: "Se dieron de baja", valor: contactos.filter((c) => c.estado === "baja").length },
      ]} />
      <div className="pnl-filtrar flex flex-col gap-3 md:flex-row md:items-center">
        <Buscador valor={busca} alCambiar={setBusca} pista="Buscar por correo, nombre o empresa" />
        <select aria-label="Filtrar por etiqueta" value={etiqueta} onChange={(e) => setEtiqueta(e.target.value)} className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground">
          <option value="">Todas las etiquetas</option>
          {etiquetas.map((e) => <option key={e}>{e}</option>)}
        </select>
        <select aria-label="Filtrar por estado" value={estado} onChange={(e) => setEstado(e.target.value as EstadoContacto)} className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground">
          <option value="">Todos los estados</option>
          {Object.entries(ESTADO).map(([k, [n]]) => <option key={k} value={k}>{n}</option>)}
        </select>
        <button type="button" onClick={() => setAbrir("nuevos")} className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-white"><UserPlus size={17} /> Agregar</button>
        <button type="button" disabled={!hallados.length} onClick={() => bajarCsv(hallados)} className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-border bg-white px-5 text-sm font-semibold text-foreground disabled:opacity-60"><Download size={17} /> Excel</button>
      </div>

      <div className="pnl-marco overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
        {elegidos.length > 0 && (
          <div className="pnl-seleccion flex flex-wrap items-center gap-2 px-4 py-3">
            <span className="mr-auto text-sm font-bold">{cuantos(elegidos.length, "elegido", "elegidos")}</span>
            <button type="button" onClick={() => void baja(elegidos)} className="h-9 rounded-lg border border-border bg-white px-4 text-sm font-semibold text-foreground">Dar de baja</button>
            <button type="button" onClick={() => void borrar(elegidos)} className="inline-flex h-9 items-center gap-2 rounded-lg bg-red-600 px-4 text-sm font-semibold text-white"><Trash2 size={15} /> Borrar</button>
          </div>
        )}
        <table className="pnl-tabla w-full text-left text-sm">
          <thead className="border-b border-border text-xs font-medium text-muted-foreground">
            <tr>
              <th className="w-12 p-4"><input type="checkbox" aria-label="Elegir todos" className="h-4 w-4 accent-primary" checked={hallados.length > 0 && elegidos.length === hallados.length} onChange={(e) => setMarcados(e.target.checked ? hallados.map((c) => c.id) : [])} /></th>
              <th className="p-4">Contacto</th>
              <th className="p-4">Estado</th>
              <th className="p-4">Llegó</th>
              <th className="p-4">Etiquetas</th>
              <th className="p-4">Ha recibido</th>
              <th className="p-4 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {!hallados.length && <tr><td colSpan={7} className="px-6 py-14 text-center text-muted-foreground">{contactos.length ? "Ninguno coincide." : "Todavía no hay contactos. Aquí queda quien pida la tabla ISA 5.1 en el blog."}</td></tr>}
            {hallados.slice(0, cuantosVer).map((c) => (
              <tr key={c.id}>
                <td data-rol="marcar" className="p-4"><input type="checkbox" aria-label={`Elegir ${c.email}`} className="h-4 w-4 accent-primary" checked={marcados.includes(c.id)} onChange={(e) => setMarcados(e.target.checked ? [...marcados, c.id] : marcados.filter((x) => x !== c.id))} /></td>
                <td data-rol="titulo" className="p-4">
                  <button type="button" onClick={() => setAbrir(c)} className="break-all text-left font-semibold text-foreground hover:underline">{c.nombre || c.email}</button>
                  {(c.nombre || c.empresa) && <span className="block break-all text-sm font-normal text-muted-foreground">{[c.nombre && c.email, c.empresa].filter(Boolean).join(" · ")}</span>}
                </td>
                <td data-rol="estado" className="p-4"><span className={cn("whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium", ESTADO[c.estado][1])}>{ESTADO[c.estado][0]}</span></td>
                <td data-rol="clave" className="p-4 text-muted-foreground">{verInstante(c.creado_en, { day: "numeric", month: "short", year: "numeric" })}</td>
                <td data-t="Etiquetas" className="p-4">{c.etiquetas.join(", ") || "—"}</td>
                <td data-t="Ha recibido" className="p-4 tabular-nums">{cuantos(c.recibidos, "correo", "correos")}</td>
                <td data-rol="acciones" className="p-4"><div className="flex items-center justify-end gap-1.5">
                  <BotonIcono titulo={`Editar ${c.email}`} onClick={() => setAbrir(c)}><Pencil size={16} /></BotonIcono>
                  <BotonIcono titulo={`Borrar ${c.email}`} color="text-red-600 hover:bg-red-100" onClick={() => void borrar([c])}><Trash2 size={16} /></BotonIcono>
                </div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {hallados.length > cuantosVer && <button type="button" onClick={() => setCuantosVer(cuantosVer + POR_VEZ)} className="mx-auto block min-h-11 rounded-lg border border-border bg-white px-6 text-sm font-semibold">Ver {Math.min(POR_VEZ, hallados.length - cuantosVer)} más</button>}

      {abrir === "nuevos" && <Agregar usadas={etiquetas} alCerrar={() => setAbrir(null)} />}
      {abrir && abrir !== "nuevos" && <Ficha c={abrir} usadas={etiquetas} alCerrar={() => setAbrir(null)} />}
    </div>
  );
}

/** Un valor que empiece por «=» se ejecutaría como fórmula al abrirlo en Excel, y lo escribió alguien de afuera. */
const celda = (v: unknown) => `"${String(v ?? "").replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`;
function bajarCsv(lista: Contacto[]) {
  const filas = [["Correo", "Nombre", "Empresa", "Estado", "Etiquetas", "Origen", "Dio permiso", "Qué aceptó"], ...lista.map((c) => [c.email, c.nombre, c.empresa, ESTADO[c.estado][0], c.etiquetas.join(", "), c.origen, verInstante(c.permiso_en), c.permiso_texto])];
  // La marca del comienzo es para que Excel lea bien las tildes.
  const url = URL.createObjectURL(new Blob(["\uFEFF" + filas.map((f) => f.map(celda).join(";")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: `contactos-voltac-${hoy()}.csv` });
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function Ficha({ c, usadas, alCerrar }: { c: Contacto; usadas: string[]; alCerrar: () => void }) {
  const [d, setD] = React.useState({ nombre: c.nombre, empresa: c.empresa, etiquetas: c.etiquetas });
  const [guardando, setGuardando] = React.useState(false);
  const [error, setError] = React.useState("");
  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    const r = await guardarContacto(c.id, d);
    setGuardando(false);
    if (r.error) return setError(r.error);
    avisar("Guardado.");
    alCerrar();
  };
  return (
    <Ventana titulo={c.email} detalle={ESTADO[c.estado][0]} ancho="max-w-xl" cambios={JSON.stringify(d) !== JSON.stringify({ nombre: c.nombre, empresa: c.empresa, etiquetas: c.etiquetas })} alCerrar={alCerrar}>
      <form onSubmit={(e) => void guardar(e)}>
        <div className="space-y-5 p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo rotulo="Nombre"><input value={d.nombre} onChange={(e) => setD({ ...d, nombre: e.target.value })} className={CAMPO} /></Campo>
            <Campo rotulo="Empresa"><input value={d.empresa} onChange={(e) => setD({ ...d, empresa: e.target.value })} className={CAMPO} /></Campo>
          </div>
          <Etiquetas puestas={d.etiquetas} usadas={usadas} alCambiar={(etiquetas) => setD({ ...d, etiquetas })} />
          <dl className="correos-permiso">
            <dt>Dio permiso</dt><dd>{verInstante(c.permiso_en)}</dd>
            <dt>Qué aceptó</dt><dd>{c.permiso_texto}</dd>
            <dt>Dónde</dt><dd>{c.origen}</dd>
            {c.baja_en && <><dt>Se dio de baja</dt><dd>{verInstante(c.baja_en)}</dd></>}
          </dl>
        </div>
        <PieFormulario guardando={guardando} texto="Guardar" error={error} />
      </form>
    </Ventana>
  );
}

/** Lee lo que se pegue: una lista, un renglón por persona o las columnas de un Excel, en cualquier orden. */
function leerPegado(texto: string) {
  const vistos = new Set<string>();
  const buenos: { email: string; nombre: string; empresa: string }[] = [];
  let malos = 0;
  const sumar = (email: string, resto: string[]) => {
    if (vistos.has(email)) return;
    vistos.add(email);
    buenos.push({ email, nombre: resto[0] ?? "", empresa: resto[1] ?? "" });
  };
  for (const renglon of texto.split(/\r?\n/)) {
    const partes = renglon.split(/[\t,;]/).map((p) => p.trim().replace(/^"|"$/g, "")).filter(Boolean);
    if (!partes.length) continue;
    // «Ana Pérez <ana@empresa.com>», como lo copia el programa de correo.
    const sueltas = partes.flatMap((p) => { const m = /^(.*?)<([^>]+)>$/.exec(p); return m ? [m[2].trim(), m[1].trim()].filter(Boolean) : [p]; });
    const correos = sueltas.map(limpiarCorreo).filter(esCorreo);
    if (!correos.length) malos++;
    else if (correos.length === 1) sumar(correos[0], sueltas.filter((p) => !p.includes("@")));
    else correos.forEach((c) => sumar(c, []));
  }
  return { buenos, malos };
}

function Agregar({ usadas, alCerrar }: { usadas: string[]; alCerrar: () => void }) {
  const [texto, setTexto] = React.useState("");
  const [etiquetas, setEtiquetas] = React.useState<string[]>([]);
  const [permiso, setPermiso] = React.useState("");
  const [guardando, setGuardando] = React.useState(false);
  const [error, setError] = React.useState("");
  const { buenos, malos } = leerPegado(texto);
  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!buenos.length) return setError("Escribe o pega al menos un correo.");
    setGuardando(true);
    setError("");
    const r = await agregarContactos(buenos, etiquetas, permiso);
    setGuardando(false);
    if (r.error) return setError(r.error);
    avisar(`${cuantos(r.nuevos ?? 0, "contacto nuevo", "contactos nuevos")}.${r.repetidos ? ` ${r.repetidos} ya ${r.repetidos === 1 ? "estaba" : "estaban"}.` : ""}`);
    alCerrar();
  };
  return (
    <Ventana titulo="Agregar contactos" detalle="Uno por renglón, o pegados desde Excel." ancho="max-w-2xl" cambios={!!texto} alCerrar={alCerrar}>
      <form onSubmit={(e) => void guardar(e)}>
        <div className="space-y-5 p-6">
          <div>
            <Campo rotulo="Correos"><textarea rows={7} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={"ana@empresa.com, Ana Pérez, Empresa S.A.S.\nluis@otra.com"} className={`${CAMPO} pnl-crece`} spellCheck={false} autoCapitalize="none" /></Campo>
            {texto.trim() && <p role="status" className="mt-1 text-sm text-muted-foreground">{cuantos(buenos.length, "correo", "correos")}{malos > 0 && `. ${cuantos(malos, "renglón", "renglones")} sin un correo bien escrito, que no entra${malos === 1 ? "" : "n"}`}.</p>}
          </div>
          <Etiquetas puestas={etiquetas} usadas={usadas} alCambiar={setEtiquetas} />
          <div>
            <Campo rotulo="Cómo te dieron permiso"><input value={permiso} onChange={(e) => setPermiso(e.target.value)} placeholder="Ej.: dejaron su tarjeta en la feria de noviembre" className={CAMPO} /></Campo>
            <p className="mt-1 text-sm text-muted-foreground">La ley 1581 pide poder demostrarlo. Agrega solo a quien aceptó recibir correos de Voltac.</p>
          </div>
        </div>
        <PieFormulario guardando={guardando} texto={buenos.length ? `Agregar ${buenos.length}` : "Agregar"} error={error} />
      </form>
    </Ventana>
  );
}
