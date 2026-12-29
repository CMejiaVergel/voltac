import { getDB } from "@/lib/db";
import BlogClient, { type Nota } from "./client";

export const dynamic = "force-dynamic";

/** Los temas se guardan como una lista en JSON; una fila dañada no puede tumbar la pantalla. */
const temasDe = (v: unknown): string[] => {
  try {
    const lista = JSON.parse(String(v ?? "[]"));
    return Array.isArray(lista) ? lista.map(String) : [];
  } catch {
    return [];
  }
};

export default async function NewsAdminPage() {
  const db = await getDB();
  const notas = (await db.all("SELECT id, titulo, slug, cuerpo, imagen_portada, keywords, fuentes, estado, fecha_creacion FROM news_entries ORDER BY id DESC")).map(({ keywords, ...n }) => ({ ...n, temas: temasDe(keywords) })) as Nota[];
  return <BlogClient notas={notas} temas={[...new Set(notas.flatMap((n) => n.temas))]} />;
}
