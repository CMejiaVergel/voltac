import { PLATAFORMA_ETIQUETA, reloj, type Compromiso, type Reunion, type Segmento } from "./tipos";

/**
 * La reunión en Markdown, para llevársela a una sesión nueva de Claude.
 *
 * Lleva el acta y la conversación corregida, no los subtítulos en bruto: pesan
 * diez veces más y arrastran los errores del reconocimiento de voz. El bruto
 * queda como opción para cuando hace falta la frase exacta.
 */
export function contextoMarkdown(
  r: Reunion,
  compromisos: Compromiso[],
  literal: Segmento[] | null = null,
): string {
  const a = r.acta;
  const l: string[] = [];
  const lista = (titulo: string, items?: string[]) => {
    if (items?.length) l.push(`## ${titulo}`, "", ...items.map((i) => `- ${i}`), "");
  };

  l.push(`# ${r.titulo}`, "");
  l.push(`- Fecha: ${(r.iniciada_en ?? r.inicia_en).replace("T", " ")} (hora de Colombia)`);
  l.push(`- Plataforma: ${PLATAFORMA_ETIQUETA[r.plataforma]}`);
  if (r.contexto_previo) l.push(`- Contexto previo: ${r.contexto_previo.replace(/\s+/g, " ")}`);
  l.push("");

  if (a) {
    l.push("## Propósito", "", a.proposito, "", "## Resumen ejecutivo", "", a.resumen_ejecutivo, "");
    lista("Objetivos", a.objetivos);
    lista("Participantes", a.participantes?.map((p) => `**${p.nombre}** (${p.rol}): ${p.aportes}`));
    if (a.temas?.length) {
      l.push("## Temas tratados", "");
      for (const t of a.temas) l.push(`### ${t.titulo}`, "", t.desarrollo, "");
    }
    lista("Puntos clave", a.puntos_clave);
    lista("Decisiones", a.decisiones);
    lista("Hitos", a.hitos);
  } else if (r.analisis) {
    l.push("## Resumen hasta ahora", "", r.analisis.resumen, "");
    lista("Acuerdos", r.analisis.acuerdos);
  }

  lista(
    "Pendientes",
    compromisos.map(
      (c) =>
        `[${c.hecho ? "x" : " "}] ${c.descripcion} · Responsable: ${c.responsable ?? "sin asignar"} · Fecha: ${c.fecha ?? "sin fecha"}`,
    ),
  );
  if (a) {
    lista("Próximos pasos", a.proximos_pasos);
    l.push("## Desarrollo de la conversación", "", a.transcripcion_resumida, "");
  }
  if (literal?.length) {
    l.push("## Transcripción literal", "", "Subtítulos automáticos, sin corregir.", "");
    for (const s of literal) l.push(`[${reloj(s.segundo)}] **${s.hablante}:** ${s.texto}`, "");
  }
  return l.join("\n").trim() + "\n";
}
