import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { ajustesBandeja, baseBandeja, carpetaCorreo } from "./base";
import { aTexto } from "./comun";
import { traerArchivo, traerCuerpo } from "./copiar";
import { FalloZoho, zoho } from "./zoho";

/**
 * Cuando un buzón de Zoho pasa del porcentaje acordado, lo más viejo se muda al servidor.
 *
 * El orden es lo que protege: se guarda todo —texto, archivos y el correo original—, se vuelve a
 * leer del disco para comprobarlo, y solo entonces se borra de Zoho. Si algo no cuadra, el correo
 * se queda donde está.
 */
// De a pocos: cada correo son varias consultas, y mientras tanto lo nuevo espera su turno.
const POR_VUELTA = 2;

export async function archivarSiHaceFalta(buzon: number): Promise<number> {
  const db = await baseBandeja();
  const { archivarDesde, archivarHasta } = await ajustesBandeja();
  const b = await db.get("SELECT * FROM buzones WHERE id = ?", [buzon]);
  if (!b?.cupo) return 0;
  const lleno = (b.usado / b.cupo) * 100;
  const { n: mudando } = await db.get("SELECT COUNT(*) n FROM cartas WHERE buzon_id = ? AND guardado_en > datetime('now', '-15 minutes')", [buzon]);
  // Una vez empieza, sigue hasta dejar aire: si parara justo en el tope, estaría empezando todos los días.
  if (lleno < (mudando ? archivarHasta : archivarDesde)) return 0;
  // Sin la historia completa no se sabe cuáles son los más viejos.
  if (await db.get("SELECT 1 FROM recorridos WHERE buzon_id = ? AND completa = 0", [buzon])) return 0;
  const viejos = await db.all("SELECT id FROM cartas WHERE buzon_id = ? AND guardado_en IS NULL AND carpeta IN ('entrada', 'enviados', 'archivo') AND destacado = 0 AND leido = 1 AND atascado IS NULL AND en < datetime('now', '-30 days') ORDER BY en LIMIT ?", [buzon, POR_VUELTA]);
  let hechos = 0;
  for (const { id } of viejos) {
    try {
      await mudar(id);
      hechos++;
    } catch (e) {
      if (!(e instanceof FalloZoho) || e.clase !== "no") throw e;
      // Uno que no se deja copiar no detiene a los demás: se anota y se queda en Zoho.
      await db.run("UPDATE cartas SET atascado = ? WHERE id = ?", [e.message, id]);
    }
  }
  if (hechos) {
    const c = await zoho(b, "", { fondo: true });
    if (c?.accountId) await db.run("UPDATE buzones SET usado = ? WHERE id = ?", [Number(c.usedStorage) || 0, buzon]);
  }
  return hechos;
}

/** Guarda un correo en el servidor, lo comprueba y lo borra de Zoho. */
export async function mudar(id: number): Promise<void> {
  const db = await baseBandeja();
  await traerCuerpo(id, true);
  const m = await db.get("SELECT * FROM cartas WHERE id = ?", [id]);
  if (!m || m.guardado_en) return;
  const b = await db.get("SELECT * FROM buzones WHERE id = ?", [m.buzon_id]);

  const crudo = await zoho(b, `/messages/${m.zid}/originalmessage`, { fondo: true });
  const original = String(crudo?.content ?? "");
  // Un correo completo trae su encabezado y, después de una línea en blanco, el resto.
  if (!/^(from|date|received|message-id|subject|return-path|mime-version)\s*:/im.test(original.slice(0, 20_000)) || (aTexto(m.cuerpo ?? "") && !/\r?\n\r?\n\s*\S/.test(original))) throw new FalloZoho("La copia de un correo viejo llegó incompleta. No se borró nada.");
  const archivos = await db.all("SELECT id, nombre FROM adjuntos WHERE mensaje_id = ?", [id]);
  if (m.adjuntos && !archivos.length) throw new FalloZoho("Un correo viejo dice traer archivos y Zoho no los entregó. No se borró nada.");
  for (const a of archivos) {
    const { ruta } = await traerArchivo(a.id, true);
    const { peso } = await db.get("SELECT peso FROM adjuntos WHERE id = ?", [a.id]);
    if ((await readFile(ruta)).length !== peso) throw new FalloZoho(`No cuadra el archivo «${a.nombre}» de un correo viejo. No se borró nada.`);
  }
  const ruta = `originales/${m.buzon_id}/${m.en.slice(0, 4)}/${m.zid}.eml`;
  const huella = createHash("sha256").update(original).digest("hex");
  await mkdir(dirname(carpetaCorreo(ruta)), { recursive: true });
  await writeFile(carpetaCorreo(ruta), original);
  if (createHash("sha256").update(await readFile(carpetaCorreo(ruta), "utf8")).digest("hex") !== huella) throw new FalloZoho("El disco no guardó bien un correo viejo. No se borró nada.");
  if ((await db.get("SELECT cuerpo FROM cartas WHERE id = ?", [id])).cuerpo === null) throw new FalloZoho("Falta el texto de un correo viejo. No se borró nada.");

  // La marca va antes de borrar: si se corta en medio, queda en los dos lados y no en ninguno.
  await db.run("UPDATE cartas SET original = ?, huella = ?, guardado_en = datetime('now') WHERE id = ?", [ruta, huella, id]);
  try {
    await zoho(b, `/folders/${m.zcarpeta}/messages/${m.zid}?expunge=true`, { metodo: "DELETE", fondo: true });
  } catch (e) {
    // Si se cortó la conexión no se sabe si alcanzó a borrarlo: se queda con la copia, que ya está comprobada.
    if (e instanceof FalloZoho && (e.codigo === 404 || (e.clase === "red" && !e.codigo))) return;
    await db.run("UPDATE cartas SET guardado_en = NULL WHERE id = ?", [id]);
    throw e;
  }
}
