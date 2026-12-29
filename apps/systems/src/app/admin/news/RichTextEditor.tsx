"use client";

import * as React from "react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import Image from "@tiptap/extension-image";
import { AlignCenter, AlignLeft, AlignRight, Bold, ImagePlus, Italic, Link as Enlace, List, ListOrdered, Loader2, Plus, Quote, Redo2, Strikethrough, Underline, Undo2 } from "lucide-react";
import { avisar, mensajeDe, preguntar } from "@voltac/core/dialogos";
import type { Datos } from "@/lib/articulo/bloques";
import { cn } from "@/lib/utils";
import { Hoja, NodoBloque, ponerBloque, type Pedido } from "./NodoBloque";
import { arreglarPegado, subirFoto } from "./pegado";

/** El texto de una noticia. El título de la página ya es el principal: aquí empiezan los subtítulos. */
export function RichTextEditor({
  content,
  onChange,
  alEditar,
  alAgregar,
}: {
  content: string;
  onChange: (html: string) => void;
  /** Abre la ventana de un bloque que ya está puesto. */
  alEditar: (p: Pedido) => void;
  /** Abre la lista de bloques; el escogido se pone donde va el cursor. */
  alAgregar: (poner: (tipo: string, datos: Datos) => void) => void;
}) {
  const [subiendo, setSubiendo] = React.useState(false);
  const ponerFoto = async (editor: Editor, foto: File) => {
    setSubiendo(true);
    try {
      const src = await subirFoto(foto);
      const alt = await preguntar({ titulo: "¿Qué se ve en la foto?", texto: "Lo leen los buscadores y quien no puede ver la pantalla.", aceptar: "Poner la foto", campo: { etiqueta: "En pocas palabras", vacio: true } });
      if (alt !== null) editor.chain().focus().setImage({ src, alt }).run();
    } catch (error) {
      avisar(mensajeDe(error), "mal");
    } finally {
      setSubiendo(false);
    }
  };
  const enPagina = React.useRef<Editor | null>(null);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ document: false, heading: { levels: [2, 3] }, link: { openOnClick: false, defaultProtocol: "https" } }),
      Hoja,
      NodoBloque.configure({ editar: alEditar }),
      TextAlign.configure({ types: ["heading", "paragraph"], alignments: ["left", "center", "right"] }),
      Image,
    ],
    content: content.replace(/<(\/?)h1\b/gi, "<$1h2"),
    immediatelyRender: false,
    onCreate: ({ editor }) => void (enPagina.current = editor),
    onUpdate: ({ editor }) => onChange(editor.isEmpty ? "" : editor.getHTML()),
    editorProps: {
      attributes: { class: "pnl-editor", "aria-label": "Texto de la publicación" },
      transformPastedHTML: arreglarPegado,
      // Una captura de pantalla recién copiada se sube y queda puesta.
      handlePaste: (_vista, e) => {
        const foto = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith("image/"));
        if (!foto || e.clipboardData?.getData("text/html") || !enPagina.current) return false;
        void ponerFoto(enPagina.current, foto);
        return true;
      },
    },
  });
  if (!editor) return <div className="h-96 rounded-xl border border-border bg-white" />;

  return (
    <div className="pnl-escrito rounded-xl border border-border bg-white">
      <Barra editor={editor} subiendo={subiendo} alSubir={(f) => void ponerFoto(editor, f)} alAgregar={() => alAgregar((tipo, datos) => ponerBloque(editor, tipo, datos))} />
      <EditorContent editor={editor} />
    </div>
  );
}

/**
 * Aparte, y solo cuando ya hay editor: un `useEditorState` que arranca sin él espera el primer
 * cambio para enterarse, y sin nada en pantalla ese cambio no llega nunca.
 */
function Barra({ editor, subiendo, alSubir, alAgregar }: { editor: Editor; subiendo: boolean; alSubir: (foto: File) => void; alAgregar: () => void }) {
  const archivo = React.useRef<HTMLInputElement>(null);

  /* Sin esto la barra no se entera de dónde está el cursor y los botones no se encienden. */
  const en = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bloque: ([2, 3] as const).find((level) => e.isActive("heading", { level })) ?? 0,
      negrilla: e.isActive("bold"),
      cursiva: e.isActive("italic"),
      subrayado: e.isActive("underline"),
      tachado: e.isActive("strike"),
      izquierda: e.isActive({ textAlign: "left" }),
      centro: e.isActive({ textAlign: "center" }),
      derecha: e.isActive({ textAlign: "right" }),
      lista: e.isActive("bulletList"),
      numerada: e.isActive("orderedList"),
      cita: e.isActive("blockquote"),
      enlace: e.isActive("link"),
      atras: e.can().undo(),
      adelante: e.can().redo(),
    }),
  });

  const ya = () => editor.chain().focus();

  const enlazar = async () => {
    const url = await preguntar({
      titulo: en.enlace ? "Cambiar el enlace" : "Poner un enlace",
      texto: en.enlace ? "Vacío, se quita." : undefined,
      aceptar: "Guardar",
      campo: { etiqueta: "Dirección", tipo: "url", valor: editor.getAttributes("link").href ?? "https://", vacio: true },
    });
    if (url === null) return;
    const limpia = url.trim().replace(/^https?:\/\/$/, "");
    if (!limpia) return void ya().extendMarkRange("link").unsetLink().run();
    // Sin texto elegido no había a qué ponerle el enlace, y el botón no hacía nada.
    if (editor.state.selection.empty && !en.enlace) return void ya().insertContent({ type: "text", text: limpia, marks: [{ type: "link", attrs: { href: limpia } }] }).run();
    ya().extendMarkRange("link").setLink({ href: limpia }).run();
  };

  const boton = (titulo: string, icono: React.ReactNode, hacer: () => void, puesto?: boolean, puede = true) => (
    <button type="button" title={titulo} aria-label={titulo} aria-pressed={puesto} disabled={!puede} onClick={hacer} className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-lg transition-colors disabled:opacity-35", puesto ? "bg-primary text-white" : "text-foreground hover:bg-secondary/10")}>
      {icono}
    </button>
  );
  const raya = <span aria-hidden="true" className="mx-1 h-6 w-px shrink-0 self-center bg-border" />;

  return (
    <div role="toolbar" aria-label="Formato del texto" className="pnl-barra-texto flex gap-0.5 border-b border-border p-1.5">
      <button type="button" onClick={alAgregar} className="pnl-agrega inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold"><Plus size={17} /> Bloque</button>
      <select aria-label="Tipo de renglón" value={en.bloque} onChange={(e) => (Number(e.target.value) ? ya().setHeading({ level: Number(e.target.value) as 2 | 3 }).run() : ya().setParagraph().run())} className="h-10 shrink-0 rounded-lg border border-border bg-white px-2 text-sm text-foreground">
        <option value={0}>Párrafo</option>
        <option value={2}>Subtítulo</option>
        <option value={3}>Subtítulo menor</option>
      </select>
      {raya}
      {boton("Negrilla", <Bold size={17} />, () => ya().toggleBold().run(), en.negrilla)}
      {boton("Cursiva", <Italic size={17} />, () => ya().toggleItalic().run(), en.cursiva)}
      {boton("Subrayado", <Underline size={17} />, () => ya().toggleUnderline().run(), en.subrayado)}
      {boton("Tachado", <Strikethrough size={17} />, () => ya().toggleStrike().run(), en.tachado)}
      {raya}
      {boton("Lista", <List size={17} />, () => ya().toggleBulletList().run(), en.lista)}
      {boton("Lista numerada", <ListOrdered size={17} />, () => ya().toggleOrderedList().run(), en.numerada)}
      {boton("Cita", <Quote size={17} />, () => ya().toggleBlockquote().run(), en.cita)}
      {raya}
      {boton("Enlace", <Enlace size={17} />, () => void enlazar(), en.enlace)}
      {boton("Foto", subiendo ? <Loader2 size={17} className="animate-spin" /> : <ImagePlus size={17} />, () => archivo.current?.click(), false, !subiendo)}
      {raya}
      {boton("Deshacer", <Undo2 size={17} />, () => ya().undo().run(), undefined, en.atras)}
      {boton("Rehacer", <Redo2 size={17} />, () => ya().redo().run(), undefined, en.adelante)}
      {raya}
      {boton("A la izquierda", <AlignLeft size={17} />, () => ya().setTextAlign("left").run(), en.izquierda)}
      {boton("Al centro", <AlignCenter size={17} />, () => ya().setTextAlign("center").run(), en.centro)}
      {boton("A la derecha", <AlignRight size={17} />, () => ya().setTextAlign("right").run(), en.derecha)}
      <input
        ref={archivo}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const foto = e.target.files?.[0];
          e.target.value = "";
          if (foto) alSubir(foto);
        }}
      />
    </div>
  );
}
