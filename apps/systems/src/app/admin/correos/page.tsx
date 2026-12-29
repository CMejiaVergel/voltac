import { ajustes, baseCorreos, correoDe, leerJson } from "@/lib/correos/base";
import { enviadosHoy } from "@/lib/correos/cola";
import type { Ajustes, Campana, Contacto, Plantilla } from "@/lib/correos/tipos";
import { publicados } from "@/lib/articulo/leer";
import { CorreosClient } from "./client";

export const dynamic = "force-dynamic";

export default async function CorreosPage() {
  const db = await baseCorreos();
  const [a, hoy, cola, contactos, plantillas, campanas, articulos] = await Promise.all([
    ajustes(),
    enviadosHoy(),
    db.get("SELECT COUNT(*) n FROM correo_envios e LEFT JOIN correo_campanas c ON c.id = e.campana_id WHERE e.estado = 'pendiente' AND (e.campana_id IS NULL OR c.estado = 'enviando')"),
    db.all("SELECT k.*, (SELECT COUNT(*) FROM correo_envios e WHERE e.contacto_id = k.id AND e.estado = 'enviado') recibidos FROM correo_contactos k ORDER BY k.id DESC"),
    db.all("SELECT * FROM correo_plantillas ORDER BY recurso IS NULL, id"),
    db.all(`
      SELECT c.*,
        (SELECT COUNT(*) FROM correo_envios e WHERE e.campana_id = c.id) total,
        (SELECT COUNT(*) FROM correo_envios e WHERE e.campana_id = c.id AND e.estado = 'enviado') enviados,
        (SELECT COUNT(*) FROM correo_envios e WHERE e.campana_id = c.id AND e.estado = 'fallido') fallidos,
        (SELECT COUNT(*) FROM correo_envios e WHERE e.campana_id = c.id AND e.estado = 'omitido') omitidos,
        (SELECT COUNT(*) FROM correo_envios e WHERE e.campana_id = c.id AND e.clic_en IS NOT NULL) clics,
        (SELECT COUNT(*) FROM correo_envios e JOIN correo_contactos k ON k.id = e.contacto_id WHERE e.campana_id = c.id AND e.enviado_en IS NOT NULL AND k.baja_en BETWEEN e.enviado_en AND datetime(e.enviado_en, '+7 days')) bajas
      FROM correo_campanas c ORDER BY COALESCE(c.sale_en, c.actualizado_en) DESC, c.id DESC`),
    publicados(),
  ]);

  // La contraseña no sale de aquí: a la pantalla solo le llega si hay una guardada.
  const paraVer: Ajustes = { conectado: !!a.conectado, remitente: a.remitente, correo: a.correo, responder: a.responder, servidor: a.servidor, puerto: a.puerto, por_dia: a.por_dia, problema: a.problema, tieneClave: !!a.clave, tieneAvisos: !!a.avisos, hoy, enCola: cola!.n };
  return (
    <CorreosClient
      ajustes={paraVer}
      contactos={contactos.map((c) => ({ ...c, etiquetas: leerJson<string[]>(c.etiquetas, []) })) as Contacto[]}
      plantillas={plantillas.map((p) => ({ ...correoDe(p.correo), id: p.id, nombre: p.nombre, recurso: p.recurso, actualizado_en: p.actualizado_en })) as Plantilla[]}
      campanas={campanas.map(({ correo, ...c }) => ({ ...c, ...correoDe(correo), etiquetas: leerJson<string[]>(c.etiquetas, []) })) as Campana[]}
      articulos={articulos.map((x) => ({ slug: x.slug, titulo: x.titulo, resumen: x.descripcion || x.resumen, portada: x.portada }))}
    />
  );
}
