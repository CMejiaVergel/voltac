/**
 * Una petición a las rutas del panel que falla con palabras.
 *
 * Casi todas las pantallas leían la respuesta solo cuando salía bien: si el servidor decía
 * que no, el botón no hacía nada y nadie se enteraba.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
export async function pedir<T = any>(
  url: string,
  { metodo = "GET", datos, archivo }: { metodo?: string; datos?: unknown; archivo?: FormData } = {},
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: metodo,
      ...(archivo ? { body: archivo } : datos === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(datos) }),
    });
  } catch {
    throw new Error("No hay conexión. Revisa el internet e intenta de nuevo.");
  }
  const j = await res.json().catch(() => null);
  if (res.ok && j?.success) return j.data as T;
  if (res.status === 401) throw new Error("Tu sesión se cerró. Vuelve a entrar para seguir.");
  throw new Error(j?.error || "No se pudo completar. Intenta de nuevo.");
}
