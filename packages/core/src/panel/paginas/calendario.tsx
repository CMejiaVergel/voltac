import { esDia, hoy } from "@voltac/core/fechas";
import { conPermiso } from "@voltac/core/permiso";
import { diasDelMes } from "@voltac/core/calendario/dias";
import { ORIGENES, origenesDe, type Origen } from "@voltac/core/calendario/comun";
import { citasEntre } from "@voltac/core/calendario/leer";
import { puedeAcceder } from "@voltac/core/roles";
import { currentVertical } from "@voltac/core/vertical";
import { Calendario } from "@voltac/core/calendario/ui/Calendario";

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
      origenes={origenesDe(currentVertical()).filter((o) => puedeAcceder(quien.rol, ORIGENES[o].ruta))}
      ver={ver && ver in ORIGENES ? (ver as Origen) : null}
      abrir={cita ?? null}
    />
  );
}
