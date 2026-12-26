import { CLIENTES, abrir, desactivar, guardar } from "../../../terceros";

export const GET = abrir(CLIENTES);
export const PUT = guardar(CLIENTES);
export const DELETE = desactivar(CLIENTES);
