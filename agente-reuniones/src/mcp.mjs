import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { comoTexto } from "./cerebro.mjs";
import { panel } from "./panel.mjs";

/**
 * Servidor MCP: deja que una sesión de Claude lea las reuniones del panel.
 * Solo lectura. La salida estándar es del protocolo: aquí no se usa console.log.
 */
const servidor = new McpServer({ name: "voltac-meetings", version: "0.1.0" });
const texto = (t) => ({ content: [{ type: "text", text: t }] });

servidor.registerTool(
  "listar_reuniones",
  { description: "Lista las reuniones recientes de Voltac con su id, fecha y estado.", inputSchema: {}, annotations: { readOnlyHint: true } },
  async () =>
    texto((await panel("listar")).reuniones.map((r) => `${r.id} | ${r.inicia_en} | ${r.plataforma} | ${r.estado} | ${r.titulo}`).join("\n") || "No hay reuniones."),
);

servidor.registerTool(
  "leer_reunion",
  {
    description: "Devuelve el acta y el resumen de una reunión. Con literal=true añade la transcripción completa, que es larga.",
    inputSchema: { id: z.number().int(), literal: z.boolean().optional() },
    annotations: { readOnlyHint: true },
  },
  async ({ id, literal }) => {
    const { reunion, segmentos } = await panel("leer", { id });
    const base = { titulo: reunion.titulo, fecha: reunion.iniciada_en ?? reunion.inicia_en, contexto_previo: reunion.contexto_previo, ...(reunion.acta ?? { analisis: reunion.analisis }) };
    return texto(JSON.stringify(base, null, 1) + (literal || !reunion.acta ? `\n\nTRANSCRIPCIÓN:\n${comoTexto(segmentos)}` : ""));
  },
);

await servidor.connect(new StdioServerTransport());
