import { PROVEEDORES, abrir, desactivar, guardar } from "../../../terceros";

export const GET = abrir(PROVEEDORES);
export const PUT = guardar(PROVEEDORES);
export const DELETE = desactivar(PROVEEDORES);
