import { after, NextResponse } from "next/server";
import { ajustes, baseCorreos, enlaceDocumento, leerJson, quienPide } from "@/lib/correos/base";
import { enviarPendientes } from "@/lib/correos/cola";
import { PERMISO, RECURSOS, esRecurso } from "@/lib/correos/recursos";
import { esCorreo, limpiarCorreo } from "@/lib/correos/tipos";

/**
 * Alguien deja su correo para recibir un documento.
 *
 * Es una puerta abierta que escribe correos: sin freno, cualquiera la usaría para llenarle el
 * buzón a otra persona. Por eso hay un tope por aparato y otro por dirección.
 */
const TOPE = { porAparato: 8, porCorreo: 3 };
const HORA = 36e5;
const pedidos = new Map<string, number[]>();

function pasado(quien: string): boolean {
  const ahora = Date.now();
  if (pedidos.size > 5000) for (const [k, v] of pedidos) if (v.at(-1)! < ahora - HORA) pedidos.delete(k);
  const suyos = (pedidos.get(quien) ?? []).filter((t) => t > ahora - HORA);
  if (suyos.length >= TOPE.porAparato) return true;
  pedidos.set(quien, [...suyos, ahora]);
  return false;
}

const no = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  const d = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const email = limpiarCorreo(d?.correo);
  if (!d || !esRecurso(d.recurso)) return no("Ese documento no existe.");
  if (!esCorreo(email)) return no("Revise el correo. Debe verse así: nombre@empresa.com");
  if (d.acepta !== true) return no("Falta su autorización para guardar el correo.");
  // Un campo que no se ve: solo lo llena un programa. Se le dice que sí para que no insista.
  if (d.apellido) return NextResponse.json({ estado: "enviado" });
  if (pasado(quienPide(req.headers))) return no("Ya hizo varios pedidos seguidos. Intente de nuevo en una hora.", 429);

  try {
    const db = await baseCorreos();
    const recurso = RECURSOS[d.recurso];
    const antes = await db.get("SELECT id, etiquetas FROM correo_contactos WHERE email = ?", [email]);
    if (antes) {
      const etiquetas = [...new Set([...leerJson<string[]>(antes.etiquetas, []), recurso.nombre])];
      // Quien se dio de baja recibe el documento que pidió, pero no vuelve solo a la lista: cualquiera pudo escribir su correo.
      await db.run("UPDATE correo_contactos SET etiquetas = ?, permiso_texto = ?, permiso_en = datetime('now') WHERE id = ?", [JSON.stringify(etiquetas), PERMISO, antes.id]);
    } else {
      await db.run("INSERT OR IGNORE INTO correo_contactos (email, origen, etiquetas, permiso_texto) VALUES (?, ?, ?, ?)", [email, recurso.pagina, JSON.stringify([recurso.nombre]), PERMISO]);
    }
    const contacto = (await db.get("SELECT id FROM correo_contactos WHERE email = ?", [email]))!.id;

    const { n } = (await db.get("SELECT COUNT(*) n FROM correo_envios WHERE contacto_id = ? AND recurso = ? AND creado_en > datetime('now', '-1 day')", [contacto, d.recurso]))!;
    if (n >= TOPE.porCorreo) return NextResponse.json({ estado: "repetido" });

    const { conectado } = await ajustes();
    const { lastID } = await db.run("INSERT INTO correo_envios (contacto_id, recurso, estado) VALUES (?, ?, ?)", [contacto, d.recurso, conectado ? "pendiente" : "directo"]);
    // Sin buzón conectado no hay cómo enviarlo: se entrega aquí mismo en vez de prometer un correo que no va a llegar.
    if (!conectado) return NextResponse.json({ estado: "directo", enlace: enlaceDocumento(lastID!) });
    after(enviarPendientes);
    return NextResponse.json({ estado: "enviado" });
  } catch (e) {
    console.error("[correos]", e);
    return no("No pudimos registrar su pedido. Intente de nuevo en un momento.", 500);
  }
}
