import { conPermiso } from "@voltac/core/permiso";
import { puedeAcceder } from "@voltac/core/roles";
import { baseBandeja } from "@/lib/bandeja/base";
import { cuentas, herramientas, listar, mios } from "@/lib/bandeja/mensajes";
import { empresasCortas } from "@voltac/core/gestion/clientes";
import { listarProyectos } from "@voltac/core/gestion/proyectos";
import { Bandeja, type Vista } from "./client";

export const dynamic = "force-dynamic";

export default async function BandejaPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const quien = await conPermiso("/admin/bandeja");
  if (!quien) return null;
  const q = await searchParams;
  const db = await baseBandeja();
  const abrir = q.abrir ? ((await mios(quien, [Number(q.abrir)]))[0] ?? null) : null;
  // Un aviso puede llevar a un correo que ya se archivó: se abre la carpeta donde está.
  const suya = abrir ? (await db.get("SELECT carpeta FROM cartas WHERE id = ?", [abrir]))?.carpeta : null;
  const vista: Vista = { ver: q.ver ?? (suya && suya !== "fuera" ? suya : "entrada"), buzon: Number(q.buzon) || 0, empresa: Number(q.empresa) || 0, carpeta: Number(q.carpeta) || 0, busca: q.busca ?? "", sinLeer: false };
  const [lista, cuenta, h, empresas, proyectos] = await Promise.all([
    listar(quien, vista),
    cuentas(quien),
    herramientas(),
    empresasCortas(),
    puedeAcceder(quien.rol, "/admin/gestion") ? listarProyectos() : [],
  ]);
  const suyos = cuenta.buzones.map((b) => b.id).join(",") || "0";
  const contactos = await db.all(
    `SELECT correo, MAX(nombre) nombre FROM (
       SELECT lower(correo) correo, nombre FROM empresa_personas WHERE correo != ''
       UNION ALL SELECT otro, CASE WHEN de = otro THEN de_nombre ELSE '' END FROM (SELECT otro, de, de_nombre FROM cartas WHERE carpeta IN ('entrada', 'enviados', 'archivo') AND otro != '' AND buzon_id IN (${suyos}) ORDER BY en DESC LIMIT 3000)
     ) GROUP BY correo LIMIT 800`,
  );
  return (
    <Bandeja
      key={JSON.stringify(q)}
      vista={vista}
      abrir={abrir}
      para={q.para ? { para: q.para, asunto: q.asunto ?? "" } : null}
      inicial={{ ...lista, salidas: null, cuenta }}
      herramientas={h}
      empresas={empresas.map((e) => ({ id: e.id, nombre: e.nombre, tono: e.tono }))}
      proyectos={proyectos.map((p) => ({ id: p.id, nombre: p.nombre, empresa_id: p.empresa_id }))}
      contactos={contactos.map((c) => ({ correo: c.correo, nombre: c.nombre }))}
      puede={{ dueno: quien.rol === "propietario", reuniones: puedeAcceder(quien.rol, "/admin/meetings"), contabilidad: puedeAcceder(quien.rol, "/admin/accounting"), gestion: puedeAcceder(quien.rol, "/admin/gestion"), clientes: puedeAcceder(quien.rol, "/admin/clientes") }}
    />
  );
}
