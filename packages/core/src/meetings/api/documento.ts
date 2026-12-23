import * as React from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { novedades, reunionPorId, segmentosDe } from "../index";
import { contextoMarkdown } from "../contexto";
import { ActaPDF } from "../pdf/ActaPDF";
import { conSesion, fallo, type ConId } from "./comun";

const nombre = (t: string) =>
  t.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "reunion";

/** El acta en PDF, o el contexto en Markdown con `?formato=md` (y `&literal=1`). */
export const GET = (req: Request, { params }: ConId) =>
  conSesion(async () => {
    const id = Number((await params).id);
    const r = await reunionPorId(id);
    if (!r) return fallo("Esa reunión no existe.", 404);
    const { compromisos } = await novedades(id, Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER);
    const q = new URL(req.url).searchParams;

    if (q.get("formato") === "md") {
      const literal = q.get("literal") === "1" || !r.acta ? await segmentosDe(id) : null;
      return new Response(contextoMarkdown(r, compromisos, literal), {
        headers: {
          "Content-Type": "text/markdown; charset=utf-8",
          "Content-Disposition": `inline; filename="${nombre(r.titulo)}.md"`,
        },
      });
    }

    if (!r.acta) return fallo("El acta todavía no está lista.", 409);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const pdf = await renderToBuffer(React.createElement(ActaPDF, { reunion: r, compromisos }) as any);
    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="Acta-${nombre(r.titulo)}.pdf"`,
      },
    });
  });
