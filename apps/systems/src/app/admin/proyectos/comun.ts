import { SERVICES } from "@/content/services";

export interface Cifra {
  label: string;
  value: string;
}

export interface Proyecto {
  id: number;
  title: string;
  techType: string;
  challenge: string;
  solution: string;
  metrics: string | null;
  imageUrl: string | null;
  isPublished: number;
  createdAt: string;
}

/** Los nombres que ya usa la página para lo que se ofrece. */
export const TIPOS = SERVICES.map((s) => s.title);

export function cifrasDe(texto: string | null): Cifra[] {
  try {
    const v = JSON.parse(texto || "[]");
    return Array.isArray(v) ? v.filter((c) => c?.label || c?.value).map((c) => ({ label: String(c.label ?? ""), value: String(c.value ?? "") })) : [];
  } catch {
    return [];
  }
}

/** Lo que le falta a un proyecto para poder salir en la página. */
export function falta(p: Pick<Proyecto, "title" | "techType" | "challenge" | "solution"> & { imageUrl: unknown }): string[] {
  return [
    !p.title.trim() && "el título",
    !p.techType.trim() && "qué se hizo",
    !p.challenge.trim() && "qué estaba costando tiempo",
    !p.solution.trim() && "qué hicimos",
    !p.imageUrl && "la foto de portada",
  ].filter((x): x is string => !!x);
}

/** «el título, qué hicimos y la foto de portada» */
export const enLista = (cosas: string[]) => (cosas.length < 2 ? cosas.join("") : `${cosas.slice(0, -1).join(", ")} y ${cosas.at(-1)}`);
