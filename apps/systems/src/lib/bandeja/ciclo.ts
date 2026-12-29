import { archivarSiHaceFalta } from "./archivar";
import { baseBandeja } from "./base";
import { copiar } from "./copiar";
import { enviarPendientes } from "./enviar";
import { FalloZoho } from "./zoho";

const casa = globalThis as typeof globalThis & { __bandeja?: NodeJS.Timeout[] };

/** Lo que corre mientras el servidor está encendido: sacar lo pendiente, traer lo nuevo y archivar lo viejo. */
export async function encenderBandeja(): Promise<void> {
  if (casa.__bandeja) return;
  casa.__bandeja = [];
  await baseBandeja();
  let vuelta = false;
  const revisar = async () => {
    if (vuelta) return;
    vuelta = true;
    try {
      for (const { id } of await (await baseBandeja()).all("SELECT id FROM buzones")) {
        await copiar(id);
        await archivarSiHaceFalta(id).catch((e) => {
          if (!(e instanceof FalloZoho)) console.error("[bandeja] archivo", e);
        });
      }
    } catch (e) {
      console.error("[bandeja]", e);
    } finally {
      vuelta = false;
    }
  };
  casa.__bandeja.push(
    setInterval(() => void enviarPendientes().catch((e) => console.error("[bandeja]", e)), 3000),
    setInterval(() => void revisar(), 60_000),
  );
  setTimeout(() => void revisar(), 5000);
}
