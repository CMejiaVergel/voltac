import { getDB } from "@/lib/db";
import NoticiasClient from "./client";

export const dynamic = "force-dynamic";

export default async function NoticiasPage() {
  const db = await getDB();
  const [noticias, lecturas] = await Promise.all([
    db.all("SELECT * FROM news_entries ORDER BY id DESC"),
    db.all("SELECT path, COUNT(*) veces FROM analytics_events WHERE event = 'page_view' AND (path LIKE '/blog/%' OR path LIKE '/noticias/%') GROUP BY path"),
  ]);
  const veces = new Map(lecturas.map((l) => [l.path, l.veces]));
  return <NoticiasClient noticias={noticias.map((n) => ({ ...n, lecturas: (veces.get(`/blog/${n.slug}`) ?? 0) + (veces.get(`/noticias/${n.slug}`) ?? 0) }))} />;
}
