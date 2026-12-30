import { getDB } from "../../../db";
import { leerEmpresa, tablaDe } from "../../empresa";
import { conceptosDe, faltaParaDian, sugerirRetenciones, uvtDe } from "../../impuestos";
import { cuerpo, responder } from "../../servidor";

/** Las retenciones que le tocarían a una factura y qué le falta para la DIAN. */
export const POST = responder("No se pudieron calcular las retenciones.", async (req) => {
  const d = await cuerpo(req);
  const emitida = d.type !== "received";
  const empresa = await leerEmpresa();
  const tabla = tablaDe(empresa);
  const tercero = d.third_party_id ? await (await getDB()).get(`SELECT * FROM ${emitida ? "acc_clients" : "acc_suppliers"} WHERE id = ?`, [d.third_party_id]) : null;
  const fecha = String(d.fecha || new Date().toISOString().slice(0, 10));
  return {
    ...sugerirRetenciones({ emitida, concepto: String(d.concepto ?? ""), base: Number(d.base) || 0, iva: Number(d.iva) || 0, fecha }, empresa, tercero ?? {}, tabla),
    conceptos: conceptosDe(tabla),
    uvt: uvtDe(fecha.slice(0, 4), tabla),
    falta: emitida ? faltaParaDian({ total: Number(d.total) || 0 }, tercero, empresa) : [],
    perfil: { persona: tercero?.persona ?? "", responsabilidades: tercero?.responsabilidades ?? "" },
  };
});
