import { readFileSync } from "node:fs";
import { join } from "node:path";
import React from "react";
import { Document, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { verDia } from "../../fechas";
import { dinero, neto, tasa, type Renglon } from "../comun";
import type { Empresa } from "../empresa";
import { CLASES_RETENCION, leerRetenciones } from "../impuestos";

/**
 * Cotizaciones y facturas en PDF.
 *
 * Es lo primero que un cliente tiene en la mano después de la página, así que lleva su misma
 * cara: el azul noche, el amarillo y la franja de colores. Los dos documentos son uno solo;
 * cambian los rótulos y lo que va al final.
 */

export const NOCHE = "#12132b";
export const TINTA = "#17181f";
export const GRIS = "#565d5a";
export const LINEA = "#d5dcd8";
export const SUAVE = "#f1f5f2";
export const SOL = "#f4df5f";
const VERDE = "#17693c";
export const FRANJA = ["#ffcf0d", "#ff8a14", "#ee1550", "#f86ca9", "#a294ff", "#0a57f5", "#0b5b63"];

export const s = StyleSheet.create({
  hoja: { paddingTop: 34, paddingBottom: 58, backgroundColor: "#ffffff", color: TINTA, fontFamily: "Helvetica", fontSize: 9, lineHeight: 1.4 },

  // El margen de arriba es para las hojas que siguen; en la primera, la cabecera lo tapa.
  cabeza: { marginTop: -34, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 40, paddingVertical: 22, backgroundColor: NOCHE },
  logo: { height: 46, objectFit: "contain", objectPosition: "left" },
  marca: { color: "#ffffff", fontFamily: "Helvetica-Bold", fontSize: 19 },
  tipo: { color: "#ffffff", fontFamily: "Helvetica-Bold", fontSize: 20, lineHeight: 1.15, textAlign: "right" },
  numero: { marginTop: 3, color: SOL, fontFamily: "Helvetica-Bold", fontSize: 10.5, textAlign: "right" },
  franja: { flexDirection: "row", height: 5 },

  cuerpo: { paddingHorizontal: 40, paddingTop: 24 },
  datos: { flexDirection: "row", gap: 22, marginBottom: 24 },
  rotulo: { marginBottom: 4, color: GRIS, fontSize: 8 },
  nombre: { fontFamily: "Helvetica-Bold", fontSize: 10.5 },
  dato: { color: GRIS, fontSize: 8.5 },
  fecha: { flexDirection: "row", justifyContent: "space-between", marginBottom: 2 },
  sello: { alignSelf: "flex-start", marginTop: 5, paddingHorizontal: 7, paddingTop: 3, paddingBottom: 2, borderRadius: 2, fontFamily: "Helvetica-Bold", fontSize: 8 },

  titulos: { flexDirection: "row", paddingBottom: 6, borderBottom: `1.5pt solid ${TINTA}`, color: GRIS, fontSize: 8 },
  fila: { flexDirection: "row", paddingVertical: 8, borderBottom: `0.5pt solid ${LINEA}` },
  cDescripcion: { flex: 1, paddingRight: 12 },
  cCantidad: { width: 42, textAlign: "right" },
  cPrecio: { width: 82, textAlign: "right" },
  cDescuento: { width: 42, textAlign: "right" },
  cIva: { width: 38, textAlign: "right" },
  cTotal: { width: 88, textAlign: "right" },

  totales: { alignSelf: "flex-end", width: 232, marginTop: 14 },
  linea: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3, paddingHorizontal: 12 },
  total: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 6, paddingTop: 10, paddingBottom: 8, paddingHorizontal: 12, borderRadius: 3, backgroundColor: NOCHE },

  bloques: { flexDirection: "row", gap: 22, marginTop: 26 },
  titulo: { marginBottom: 4, fontFamily: "Helvetica-Bold", fontSize: 9.5 },
  aceptar: { marginTop: 24, padding: 14, borderRadius: 3, backgroundColor: SUAVE },

  // Desde arriba (la hoja carta mide 792 pt): con `bottom`, la librería lo pone fuera del papel.
  pie: { position: "absolute", top: 748, right: 40, left: 40, flexDirection: "row", justifyContent: "space-between", paddingTop: 8, borderTop: `0.5pt solid ${LINEA}`, color: GRIS, fontSize: 7.5 },
});

/** Solo se imprime el estado que le dice algo a quien recibe el papel. */
const SELLO: Record<string, { backgroundColor: string; color: string }> = {
  Borrador: { backgroundColor: "#ebefed", color: GRIS },
  Vencida: { backgroundColor: "#ffe5b0", color: "#693300" },
  Rechazada: { backgroundColor: "#fad5dd", color: "#970930" },
  Anulada: { backgroundColor: "#fad5dd", color: "#970930" },
  Acreditada: { backgroundColor: "#e6defa", color: "#4b2e83" },
  Pagada: { backgroundColor: "#cde7d3", color: "#12552f" },
  "Parcialmente pagada": { backgroundColor: "#ffe5b0", color: "#693300" },
};

const LOGOS: Record<string, string> = {
  "Voltac Systems": "Logo_fondo_oscuro.png",
  "Voltac Energy": "logo_horizontal_fondo_oscuro.png",
};

/** Se lee aquí: si se le pasa la ruta, la librería la confunde en Windows con una dirección web. */
export function logoDe(empresa: Empresa): { data: Buffer; format: "png" } | null {
  try {
    return { data: readFileSync(join(process.cwd(), "public", LOGOS[empresa.nombre])), format: "png" };
  } catch {
    return null; // Sin el archivo va el nombre escrito.
  }
}

const LARGA = { day: "numeric", month: "long", year: "numeric" } as const;

/* eslint-disable @typescript-eslint/no-explicit-any */
type Tercero = Record<string, any> | null | undefined;

function Parte({ rotulo, nombre, datos }: { rotulo: string; nombre: string; datos: (string | null | undefined | false)[] }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={s.rotulo}>{rotulo}</Text>
      <Text style={s.nombre}>{nombre}</Text>
      {datos.filter(Boolean).map((d) => (
        <Text key={String(d)} style={s.dato}>{d}</Text>
      ))}
    </View>
  );
}

function Linea({ rotulo, valor, color }: { rotulo: string; valor: string; color?: string }) {
  return (
    <View style={[s.linea, color ? { color } : {}]}>
      <Text style={color ? {} : { color: GRIS }}>{rotulo}</Text>
      <Text>{valor}</Text>
    </View>
  );
}

function Papel({
  tipo,
  doc,
  renglones,
  empresa,
  tercero,
  rotuloTercero,
  nombreTercero,
  recibida = false,
  vence,
  pagos = [],
  children,
}: {
  tipo: string;
  doc: any;
  renglones: Renglon[];
  empresa: Empresa;
  tercero: Tercero;
  rotuloTercero: string;
  nombreTercero: string;
  /** En una factura recibida quien cobra es el proveedor y los datos van cambiados de lado. */
  recibida?: boolean;
  vence: { rotulo: string; dia: string };
  pagos?: any[];
  children?: React.ReactNode;
}) {
  const moneda = doc.currency || "COP";
  const plata = (n: number) => dinero(n, moneda);
  const logo = logoDe(empresa);
  const pagado = pagos.reduce((a, p) => a + p.amount + (p.withheld || 0), 0);
  const retenciones = leerRetenciones(doc.retenciones);
  const notas = Number(doc.notas) || 0;
  const cambia = pagado > 0 || retenciones.length > 0 || notas > 0;
  const saldo = ["Pagada", "Acreditada"].includes(doc.status) ? 0 : (doc.saldo ?? doc.total - pagado);
  const conDescuento = renglones.some((r) => Number(r.discount_pct) > 0);

  const nosotros = (
    <Parte
      key="nosotros"
      rotulo={recibida ? "Para" : "De"}
      nombre={empresa.razon}
      datos={[`NIT ${empresa.nit}`, empresa.correo, empresa.telefono, empresa.direccion, empresa.web]}
    />
  );
  const ellos = (
    <Parte
      key="ellos"
      rotulo={rotuloTercero}
      nombre={nombreTercero}
      datos={[
        tercero?.document_number && `${tercero.document_type || "NIT"} ${tercero.document_number}`,
        tercero?.email,
        tercero?.phone,
        tercero?.address,
      ]}
    />
  );

  return (
    <Document title={`${doc.number} · ${empresa.nombre}`} author={empresa.nombre} language="es-CO">
      <Page size="LETTER" style={s.hoja}>
        <View style={s.cabeza}>
          {/* eslint-disable-next-line jsx-a11y/alt-text -- es la de react-pdf, no la de HTML */}
          {logo ? <Image src={logo} style={s.logo} /> : <Text style={s.marca}>{empresa.nombre}</Text>}
          <View style={{ alignItems: "flex-end" }}>
            <Text style={s.tipo}>{tipo}</Text>
            <Text style={s.numero}>{doc.number}</Text>
          </View>
        </View>
        <View style={s.franja}>
          {FRANJA.map((c) => <View key={c} style={{ flex: 1, backgroundColor: c }} />)}
        </View>

        <View style={s.cuerpo}>
          <View style={s.datos}>
            {recibida ? [ellos, nosotros] : [nosotros, ellos]}
            <View style={{ width: 172 }}>
              <Text style={s.rotulo}>Fechas</Text>
              <View style={s.fecha}>
                <Text style={{ color: GRIS }}>Emisión</Text>
                <Text>{verDia(doc.issue_date, LARGA)}</Text>
              </View>
              <View style={s.fecha}>
                <Text style={{ color: GRIS }}>{vence.rotulo}</Text>
                <Text style={{ fontFamily: "Helvetica-Bold" }}>{verDia(vence.dia, LARGA)}</Text>
              </View>
              {SELLO[doc.status] && <Text style={[s.sello, SELLO[doc.status]]}>{doc.status}</Text>}
            </View>
          </View>

          {/* Los títulos se repiten en cada hoja mientras sigan los renglones, y ni una más. */}
          <View>
            <View style={s.titulos} fixed>
              <Text style={s.cDescripcion}>Descripción</Text>
              <Text style={s.cCantidad}>Cant.</Text>
              <Text style={s.cPrecio}>Precio</Text>
              {conDescuento && <Text style={s.cDescuento}>Dto.</Text>}
              <Text style={s.cIva}>IVA</Text>
              <Text style={s.cTotal}>Subtotal</Text>
            </View>
            {renglones.map((r, i) => (
              <View key={i} style={s.fila} wrap={false}>
                <Text style={s.cDescripcion}>{r.description}</Text>
                <Text style={s.cCantidad}>{r.quantity}</Text>
                <Text style={s.cPrecio}>{plata(Number(r.unit_price))}</Text>
                {conDescuento && <Text style={s.cDescuento}>{Number(r.discount_pct) ? `${r.discount_pct}%` : "—"}</Text>}
                <Text style={s.cIva}>{tasa(r.tax_id) ? `${tasa(r.tax_id)}%` : "—"}</Text>
                <Text style={[s.cTotal, { fontFamily: "Helvetica-Bold" }]}>{plata(neto(r))}</Text>
              </View>
            ))}
          </View>

          <View style={s.totales} wrap={false}>
            <Linea rotulo="Subtotal" valor={plata(doc.subtotal)} />
            {doc.discount > 0 && <Linea rotulo={`Descuento ${doc.discount}%`} valor={`-${plata((doc.subtotal * doc.discount) / 100)}`} />}
            <Linea rotulo="IVA" valor={plata(doc.tax_total)} />
            {cambia && <Linea rotulo="Total" valor={plata(doc.total)} />}
            {retenciones.map((r, i) => <Linea key={i} rotulo={`${CLASES_RETENCION[r.clase]} ${String(r.tarifa).replace(".", ",")}%`} valor={`-${plata(r.valor)}`} />)}
            {notas > 0 && <Linea rotulo="Notas crédito" valor={`-${plata(notas)}`} />}
            {pagado > 0 && <Linea rotulo="Pagado" valor={`-${plata(pagado)}`} color={VERDE} />}
            <View style={s.total}>
              <Text style={{ color: SOL, fontFamily: "Helvetica-Bold", fontSize: 10 }}>{cambia ? (pagado > 0 ? "Saldo" : "A pagar") : "Total"}</Text>
              <Text style={{ color: "#ffffff", fontFamily: "Helvetica-Bold", fontSize: 14, lineHeight: 1.1 }}>
                {plata(Math.max(0, saldo))}
              </Text>
            </View>
          </View>

          {(doc.notes || doc.terms) && (
            <View style={s.bloques}>
              {doc.notes && (
                <View style={{ flex: 1 }}>
                  <Text style={s.titulo}>Notas</Text>
                  <Text>{doc.notes}</Text>
                </View>
              )}
              {doc.terms && (
                <View style={{ flex: 1 }}>
                  <Text style={s.titulo}>Condiciones</Text>
                  <Text>{doc.terms}</Text>
                </View>
              )}
            </View>
          )}

          {pagos.length > 0 && (
            <View style={{ marginTop: 24 }} wrap={false}>
              <Text style={s.titulo}>{recibida ? "Pagos hechos" : "Pagos recibidos"}</Text>
              {pagos.map((p) => (
                <View key={p.id} style={[s.fecha, { paddingVertical: 3, borderBottom: `0.5pt solid ${LINEA}` }]}>
                  <Text style={{ color: GRIS }}>
                    {[verDia(p.date, LARGA), p.method, p.reference, p.withheld > 0 && `incluye ${plata(p.withheld)} de retenciones`].filter(Boolean).join(" · ")}
                  </Text>
                  <Text style={{ color: VERDE, fontFamily: "Helvetica-Bold" }}>{plata(p.amount + (p.withheld || 0))}</Text>
                </View>
              ))}
            </View>
          )}
          {children}
        </View>

        <View style={s.pie} fixed>
          <Text>{`${empresa.razon} · NIT ${empresa.nit} · ${empresa.web}`}</Text>
          <Text render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}

export function QuotePDF({ quote, items, client, empresa }: { quote: any; items: Renglon[]; client?: Tercero; empresa: Empresa }) {
  return (
    <Papel
      tipo="Cotización"
      doc={quote}
      renglones={items}
      empresa={empresa}
      tercero={client}
      rotuloTercero="Para"
      nombreTercero={client?.name || quote.client_name || "—"}
      vence={{ rotulo: "Válida hasta", dia: quote.expiry_date }}
    >
      <View style={s.aceptar} wrap={false}>
        <Text style={s.titulo}>Para aceptarla</Text>
        <Text style={{ color: GRIS }}>
          {`Escríbanos a ${empresa.correo}${empresa.telefono ? ` o al ${empresa.telefono}` : ""} con el número ${quote.number}. Los precios se mantienen hasta el ${verDia(quote.expiry_date, LARGA)}.`}
        </Text>
      </View>
    </Papel>
  );
}

export function InvoicePDF({ invoice, items, payments = [], thirdParty, empresa }: { invoice: any; items: Renglon[]; payments?: any[]; thirdParty?: Tercero; empresa: Empresa }) {
  const emitida = invoice.type === "emitted";
  return (
    <Papel
      tipo={emitida ? "Factura" : "Factura recibida"}
      doc={invoice}
      renglones={items}
      empresa={empresa}
      tercero={thirdParty}
      rotuloTercero={emitida ? "Para" : "De"}
      nombreTercero={thirdParty?.name || invoice.third_party_name || "—"}
      recibida={!emitida}
      vence={{ rotulo: "Vence", dia: invoice.due_date }}
      pagos={payments}
    >
      {emitida && (
        <Text style={[s.dato, { marginTop: 22 }]}>
          {invoice.cufe ? `CUFE: ${invoice.cufe}` : "Este documento informa el cobro. La factura electrónica de venta es la que valida la DIAN y llega por correo."}
        </Text>
      )}
    </Papel>
  );
}
/* eslint-enable @typescript-eslint/no-explicit-any */
