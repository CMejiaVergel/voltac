"use client";

import * as React from "react";
import { AlignCenter, Bold, Eraser, Italic, Link2, List, ListOrdered, Underline } from "lucide-react";
import { preguntar } from "@voltac/core/dialogos";

/** Donde se escribe un correo. Al pegar entra solo el texto: el formato de otra página se ve roto en el correo de quien lo recibe. */
export function Editor({ valor, alCambiar, letra = 16, rotulo = "Texto del correo", foco }: { valor: string; alCambiar: (html: string) => void; letra?: number; rotulo?: string; foco?: boolean }) {
  const caja = React.useRef<HTMLDivElement>(null);
  const ultimo = React.useRef<string | null>(null);
  React.useEffect(() => {
    // Solo se reescribe cuando cambia desde afuera, para no mover el cursor.
    if (caja.current && valor !== ultimo.current) {
      caja.current.innerHTML = valor;
      ultimo.current = valor;
    }
  }, [valor]);
  React.useEffect(() => {
    document.execCommand("defaultParagraphSeparator", false, "p");
    if (foco) caja.current?.focus();
  }, [foco]);
  const avisa = () => {
    ultimo.current = caja.current!.innerHTML;
    alCambiar(ultimo.current);
  };
  const orden = (c: string, v?: string) => {
    caja.current?.focus();
    document.execCommand(c, false, v);
    avisa();
  };
  const enlazar = async () => {
    const s = window.getSelection();
    const donde = s?.rangeCount && caja.current?.contains(s.anchorNode) ? s.getRangeAt(0).cloneRange() : null;
    const url = await preguntar({ titulo: "Poner un enlace", texto: "", aceptar: "Poner enlace", campo: { etiqueta: "Dirección", tipo: "url", valor: "https://" } });
    if (!url || !/^(https?:\/\/|mailto:)\S+/i.test(url)) return;
    caja.current?.focus();
    if (donde) {
      s!.removeAllRanges();
      s!.addRange(donde);
    }
    if (!donde || donde.collapsed) {
      const t = url.replace(/[<>"&]/g, (c) => `&#${c.charCodeAt(0)};`);
      document.execCommand("insertHTML", false, `<a href="${t}">${t}</a>&nbsp;`);
    } else document.execCommand("createLink", false, url);
    avisa();
  };
  const BOTONES: [string, React.ReactNode, () => void][] = [
    ["Negrita", <Bold key="b" size={18} />, () => orden("bold")],
    ["Cursiva", <Italic key="i" size={18} />, () => orden("italic")],
    ["Subrayado", <Underline key="u" size={18} />, () => orden("underline")],
    ["Lista", <List key="l" size={18} />, () => orden("insertUnorderedList")],
    ["Lista numerada", <ListOrdered key="n" size={18} />, () => orden("insertOrderedList")],
    ["Centrar", <AlignCenter key="c" size={18} />, () => orden(document.queryCommandState("justifyCenter") ? "justifyLeft" : "justifyCenter")],
    ["Enlace", <Link2 key="e" size={18} />, () => void enlazar()],
    ["Quitar formato", <Eraser key="q" size={18} />, () => orden("removeFormat")],
  ];
  return (
    <div className="cor-editor">
      <div role="toolbar" aria-label="Formato">
        {BOTONES.map(([nombre, dibujo, hacer]) => <button key={nombre} type="button" aria-label={nombre} title={nombre} onMouseDown={(e) => e.preventDefault()} onClick={hacer}>{dibujo}</button>)}
      </div>
      <div ref={caja} role="textbox" aria-multiline="true" aria-label={rotulo} contentEditable suppressContentEditableWarning style={{ fontSize: letra }} onInput={avisa} onPaste={(e) => {
        e.preventDefault();
        document.execCommand("insertText", false, e.clipboardData.getData("text/plain"));
      }} />
    </div>
  );
}
