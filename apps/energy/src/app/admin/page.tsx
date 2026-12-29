import { getDB } from "@/lib/db";
import { verInstante } from "@voltac/core/fechas";
import { Inicio, type Publicado } from "@voltac/core/panel/Inicio";

export const dynamic = "force-dynamic";

const proyectos = async (): Promise<Publicado[]> => (await getDB()).all("SELECT id, name titulo, city || ', ' || power || ' ' || powerUnit detalle, imageUrl foto FROM projects WHERE isPublished = 1 ORDER BY id DESC");
const noticias = async (): Promise<Publicado[]> =>
  (await (await getDB()).all("SELECT id, titulo, imagen_portada foto, fecha_publicacion fecha FROM news_entries WHERE estado = 1 ORDER BY fecha_publicacion DESC")).map((x) => ({ ...x, detalle: verInstante(x.fecha, { day: "numeric", month: "short", year: "numeric" }) }));

export default function InicioPage() {
  return <Inicio notaProyectos="Instalaciones y mantenimientos" proyectos={proyectos} noticias={noticias} />;
}
