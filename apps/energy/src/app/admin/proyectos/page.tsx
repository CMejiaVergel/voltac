import { getDB } from "@/lib/db";
import ProyectosClient from "./client";

export const dynamic = "force-dynamic";

export default async function AdminProyectosPage() {
  const db = await getDB();
  return <ProyectosClient proyectos={await db.all("SELECT * FROM projects ORDER BY isPublished DESC, id DESC")} />;
}
