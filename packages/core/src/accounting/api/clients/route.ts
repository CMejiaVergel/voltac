import { CLIENTES, crear, listar } from "../../terceros";

export const GET = listar(CLIENTES);
export const POST = crear(CLIENTES);
