import { horaTexto, momento } from "@/content/jornada";

function hora24(minutos: number): string {
  return `${String(Math.floor(minutos / 60)).padStart(2, "0")}:${String(minutos % 60).padStart(2, "0")}`;
}

/** Hora y nombre de cada escena, con la misma jerarquía: la hora es parte del título. */
export function Rotulo({ id, children, className = "" }: { id: string; children: React.ReactNode; className?: string }) {
  const m = momento(id);
  return (
    <h2 className={`rotulo ${className}`}>
      <time dateTime={hora24(m.minutos)}>{horaTexto(m.minutos)}</time> <span>{children}</span>
    </h2>
  );
}
