"use client";

import * as React from "react";
import { Node, NodeViewWrapper, ReactNodeViewRenderer, type Editor, type NodeViewProps } from "@tiptap/react";
import { NodeSelection } from "@tiptap/pm/state";
import { ArrowDown, ArrowUp, Box, CalendarDays, ChartColumn, CircleHelp, Image as Foto, Layers, Lightbulb, ListChecks, ListOrdered, Pencil, Play, Shapes, Sigma, Table, TextCursorInput, Trash2, TrendingUp, type LucideIcon } from "lucide-react";
import { bloqueDe, guardado, ordenar, texto, type Datos, type TipoBloque } from "@/lib/articulo/bloques";
import { piezaDe } from "@/lib/articulo/piezas";
import { escapar } from "@/lib/articulo/texto";

export const ICONOS: Record<TipoBloque, LucideIcon> = {
  nota: Lightbulb,
  pasos: ListOrdered,
  linea: CalendarDays,
  lista: ListChecks,
  formula: Sigma,
  cifras: TrendingUp,
  tabla: Table,
  grafica: ChartColumn,
  figura: Foto,
  interactivo: Box,
  video: Play,
  simbologia: Shapes,
  quantycs: Layers,
  preguntas: CircleHelp,
};

/** Un bloque que se va a llenar o a cambiar en su ventana. */
export interface Pedido {
  tipo: string;
  datos: Datos;
  nuevo?: boolean;
  guardar: (datos: Datos) => void;
}

/** El artículo admite bloques entre párrafo y párrafo, no dentro de una lista ni de una cita. */
export const Hoja = Node.create({ name: "doc", topNode: true, content: "(block | bloque)+" });

export const NodoBloque = Node.create<{ editar: (p: Pedido) => void }>({
  name: "bloque",
  atom: true,
  draggable: true,
  addOptions: () => ({ editar: () => {} }),
  addAttributes: () => ({ tipo: { default: "nota" }, datos: { default: {} } }),
  parseHTML: () => [
    {
      tag: "section[data-bloque]",
      priority: 100,
      getAttrs: (el) => {
        const tipo = el.getAttribute("data-bloque") ?? "";
        try {
          const datos = ordenar(tipo, JSON.parse(el.getAttribute("data-datos") ?? ""));
          return datos && { tipo, datos };
        } catch {
          return false;
        }
      },
    },
  ],
  renderHTML: ({ node }) => {
    const seccion = document.createElement("section");
    const g = guardado(node.attrs.tipo, node.attrs.datos);
    if (g) {
      Object.entries(g.atributos).forEach(([k, v]) => seccion.setAttribute(k, v));
      seccion.innerHTML = g.dentro;
    }
    return seccion;
  },
  addNodeView: () => ReactNodeViewRenderer(Vista),
});

/** Pone un bloque donde va el cursor: en el renglón vacío, o debajo del párrafo que se está escribiendo. */
export function ponerBloque(editor: Editor, tipo: string, datos: Datos) {
  const { $from, $to } = editor.state.selection;
  const nodo = { type: "bloque", attrs: { tipo, datos } };
  const debajo = $to.depth ? $to.after(1) : $to.pos;
  const vacio = $from.depth === 1 && $from.parent.type.name === "paragraph" && !$from.parent.content.size;
  editor
    .chain()
    .insertContentAt(vacio ? { from: $from.before(1), to: debajo } : debajo, nodo)
    .scrollIntoView()
    .run();
}

function Vista({ node, editor, extension, getPos, updateAttributes, deleteNode, selected }: NodeViewProps) {
  const { tipo, datos } = node.attrs as { tipo: TipoBloque; datos: Datos };
  const b = bloqueDe(tipo);
  if (!b) return null;
  const Icono = ICONOS[tipo];
  const falta = b.falta(datos);
  const pieza = tipo === "interactivo" ? piezaDe(texto(datos, "pieza")) : undefined;
  const html = pieza ? `<p><strong>${escapar(texto(datos, "titulo") || pieza.titulo)}</strong></p><p>${escapar(pieza.para)}</p>` : b.html(datos);

  const editar = () => (extension.options as { editar: (p: Pedido) => void }).editar({ tipo, datos, guardar: (d) => updateAttributes({ datos: d }) });

  /** El cursor pasa al texto: así Ctrl+Z devuelve el bloque, y no lo último del título. En el celular no, que abriría el teclado. */
  const alTexto = () => void (window.matchMedia("(pointer: fine)").matches && editor.commands.focus(null, { scrollIntoView: false }));

  const mover = (hacia: -1 | 1) => {
    const pos = getPos();
    if (pos === undefined) return;
    const { state, view } = editor;
    const vecino = state.doc.maybeChild(state.doc.resolve(pos).index(0) + hacia);
    if (!vecino) return;
    const destino = hacia < 0 ? pos - vecino.nodeSize : pos + vecino.nodeSize;
    const tr = state.tr.delete(pos, pos + node.nodeSize).insert(destino, node);
    view.dispatch(tr.setSelection(NodeSelection.create(tr.doc, destino)).scrollIntoView());
    alTexto();
  };

  const quitar = () => {
    deleteNode();
    alTexto();
  };

  const escribirDebajo = () => {
    const pos = getPos();
    if (pos === undefined) return;
    const fin = pos + node.nodeSize;
    editor.chain().insertContentAt(fin, { type: "paragraph" }).setTextSelection(fin + 1).focus().run();
  };

  const boton = (titulo: string, icono: React.ReactNode, hacer: () => void) => (
    <button type="button" title={titulo} aria-label={`${titulo}: ${b.nombre}`} onMouseDown={(e) => e.preventDefault()} onClick={hacer}>
      {icono}
    </button>
  );

  return (
    <NodeViewWrapper className="pnl-trozo" data-puesto={selected ? "" : undefined} data-falta={falta ? "" : undefined} contentEditable={false}>
      <div className="pnl-trozo__cab" data-drag-handle="">
        <Icono size={18} aria-hidden="true" />
        <strong>{b.nombre}</strong>
        <span className="pnl-trozo__botones">
          {boton("Editar", <Pencil size={17} />, editar)}
          {boton("Subir", <ArrowUp size={17} />, () => mover(-1))}
          {boton("Bajar", <ArrowDown size={17} />, () => mover(1))}
          {boton("Escribir debajo", <TextCursorInput size={17} />, escribirDebajo)}
          {boton("Quitar", <Trash2 size={17} />, quitar)}
        </span>
      </div>
      {falta && <p className="pnl-trozo__falta">{falta}</p>}
      {/* Es el mismo HTML que se guarda: lo arma `bloques.ts` con todo ya escapado. */}
      <div className="pnl-trozo__dentro" onClick={editar} dangerouslySetInnerHTML={{ __html: html }} />
    </NodeViewWrapper>
  );
}
