import { PROVEEDORES, crear, listar } from "../../terceros";

export const GET = listar(PROVEEDORES);
export const POST = crear(PROVEEDORES);
