import Link from "next/link";

/** Una dirección del panel que no existe, o que no es de quien la pide: no se dice cuál de las dos. */
export function NoExiste() {
  return (
    <div className="pnl-cartel flex flex-col items-start gap-5">
      <div>
        <h1 className="text-3xl font-black tracking-tight text-secondary">Esta pantalla no existe</h1>
        <p className="mt-1 text-secondary/60">El enlace puede estar viejo o mal copiado.</p>
      </div>
      <Link href="/admin" className="inline-flex h-11 items-center rounded-lg bg-primary px-6 text-sm font-semibold text-white">Ir al inicio del panel</Link>
    </div>
  );
}
