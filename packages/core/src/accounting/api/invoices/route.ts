import { getDB } from "../../../db";
import { estadoFactura } from "../../comun";
import { COBRADO, NOTAS, SALDO } from "../../ciclo";
import { crearFactura } from "../../documentos";
import { cuerpo, responder } from "../../servidor";

/** Las facturas de un tipo, con lo que ya se pagó de cada una. */
export const GET = responder("No se pudieron cargar las facturas.", async (req) => {
  const busca = new URL(req.url).searchParams;
  const tipo = busca.get("type");
  const estado = busca.get("status");
  const db = await getDB();
  const filas = await db.all(
    `SELECT i.*, q.number AS quote_number,
            CASE WHEN i.type = 'emitted' THEN c.name ELSE s.name END AS third_party_name,
            CASE WHEN i.type = 'emitted' THEN c.phone ELSE s.phone END AS third_party_phone,
            CASE WHEN i.type = 'emitted' THEN c.email ELSE s.email END AS third_party_email,
            (${COBRADO} WHERE p.invoice_id = i.id) AS paid, (${NOTAS}) AS notas, ${SALDO} AS balance
     FROM acc_invoices i
     LEFT JOIN acc_clients c ON i.type = 'emitted' AND i.third_party_id = c.id
     LEFT JOIN acc_suppliers s ON i.type = 'received' AND i.third_party_id = s.id
     LEFT JOIN acc_quotes q ON i.quote_id = q.id
     ${tipo ? "WHERE i.type = ?" : ""}
     ORDER BY i.issue_date DESC, i.id DESC`,
    tipo ? [tipo] : [],
  );
  const facturas = filas.map((f) => {
    const cerrada = ["Pagada", "Acreditada", "Anulada"].includes(f.status);
    return { ...f, status: estadoFactura(f), balance: cerrada ? 0 : Math.max(0, f.balance) };
  });
  return estado ? facturas.filter((f) => f.status === estado) : facturas;
});

export const POST = responder("No se pudo crear la factura.", async (req) => crearFactura(await cuerpo(req)));
