import { esDia, hoy } from "@voltac/core/fechas";
import { conPermiso } from "@voltac/core/permiso";
import { diasDelMes } from "@/lib/calendario/dias";
import { ORIGENES, type Origen } from "@/lib/calendario/comun";
import { citasEntre } from "@/lib/calendario/leer";
import { puedeAcceder } from "@voltac/core/roles";
import { Calendario } from "./client";

export const dynamic = "force-dynamic";

export default async function CalendarioPage({ searchParams }: { searchParams: Promise<{ dia?: string; ver?: string; cita?: string }> }) {
  const quien = await conPermiso("/admin/calendario");
  if (!quien) return null;
  const { dia, ver, cita } = await searchParams;
  const ancla = esDia(dia) ? dia.slice(0, 10) : hoy();
  const dias = diasDelMes(ancla);
  return (
    <Calendario
      key={`${dia}-${ver}-${cita}`}
      ancla={ancla}
      citas={await citasEntre(dias[0], dias.at(-1)!, quien.rol, quien.usuario)}
      origenes={(Object.keys(ORIGENES) as Origen[]).filter((o) => puedeAcceder(quien.rol, ORIGENES[o].ruta))}
      ver={ver && ver in ORIGENES ? (ver as Origen) : null}
      abrir={cita ?? null}
    />
  );
}
