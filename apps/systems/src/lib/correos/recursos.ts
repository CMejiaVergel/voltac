import { PDF } from "@/content/simbologia";

/** Los documentos que se piden con el correo. El archivo vive fuera de `public`: solo sale con un enlace firmado. */
export const RECURSOS = {
  "isa-5-1": {
    nombre: "Tabla de símbolos ISA 5.1",
    archivo: "recursos/simbolos-isa-5-1-voltac.pdf",
    descarga: "Simbolos ISA 5.1 - Voltac.pdf",
    paginas: PDF.paginas,
    peso: PDF.peso,
    pagina: "/blog/que-es-un-pid",
  },
} as const;
export type ClaveRecurso = keyof typeof RECURSOS;
export const esRecurso = (v: unknown): v is ClaveRecurso => typeof v === "string" && Object.hasOwn(RECURSOS, v);

/** Lo que acepta quien deja su correo. Se guarda tal cual, con la fecha: es la prueba que pide la ley 1581. */
export const PERMISO = "Autorizo a Voltac a guardar mi correo para enviarme este documento y novedades de sus soluciones y su blog. Puedo dejar de recibirlas cuando quiera.";
