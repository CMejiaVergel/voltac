import { conPermiso } from "@voltac/core/permiso";
import { listarUsuarios } from "@voltac/core/usuarios";
import { baseBandeja, misBuzones } from "@/lib/bandeja/base";
import { herramientas } from "@/lib/bandeja/mensajes";
import { firmaHtml } from "@/lib/bandeja/diseno";
import { ALCANCES } from "@/lib/bandeja/zoho";
import { empresasCortas } from "@voltac/core/gestion/clientes";
import { Ajustes } from "./client";

export const dynamic = "force-dynamic";

export default async function AjustesCorreoPage() {
  const quien = await conPermiso("/admin/bandeja");
  if (!quien) return null;
  const dueno = quien.rol === "propietario";
  const db = await baseBandeja();
  const [buzones, h, empresas, carpetas, personas, accesos] = await Promise.all([
    misBuzones(quien),
    herramientas(),
    empresasCortas(),
    db.all("SELECT id, nombre, tono FROM carpetas ORDER BY nombre"),
    dueno ? listarUsuarios() : [],
    dueno ? db.all("SELECT buzon_id, usuario FROM buzon_accesos") : [],
  ]);
  const enServidor = await db.all("SELECT buzon_id, COUNT(*) n, SUM(guardado_en IS NOT NULL) guardados, SUM(atascado IS NOT NULL AND guardado_en IS NULL) atascados FROM cartas GROUP BY buzon_id");
  return (
    <Ajustes
      dueno={dueno}
      buzones={buzones}
      firmas={h.firmas.map((f) => ({ ...f, html: firmaHtml(f.datos) }))}
      respuestas={h.respuestas}
      reglas={h.reglas}
      ajustes={h.ajustes}
      empresas={empresas.map((e) => ({ id: e.id, nombre: e.nombre }))}
      carpetas={carpetas.map((c) => ({ id: c.id, nombre: c.nombre, tono: c.tono }))}
      personas={personas.filter((p) => p.rol !== "propietario" && p.activo).map((p) => ({ usuario: p.usuario, nombre: p.nombre || p.usuario }))}
      accesos={accesos.map((a) => ({ buzon_id: a.buzon_id, usuario: a.usuario }))}
      copia={Object.fromEntries(enServidor.map((s) => [s.buzon_id, { n: s.n, guardados: s.guardados, atascados: s.atascados }]))}
      alcances={ALCANCES}
    />
  );
}
