import React from "react";
import { Document, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { diasHasta, verDia } from "../../fechas";
import { dinero, neto, tasa, type Renglon } from "../comun";
import type { Empresa } from "../empresa";
import { pagosPara, type Bloque, type Propuesta } from "../propuesta";
import { FRANJA, GRIS, LINEA, NOCHE, SOL, SUAVE, TINTA, logoDe, s } from "./VoltacPDF";

const p = StyleSheet.create({
  hoja: { paddingTop: 44, paddingBottom: 64, paddingHorizontal: 48, backgroundColor: "#ffffff", color: TINTA, fontFamily: "Helvetica", fontSize: 10, lineHeight: 1.55 },
  portada: { backgroundColor: NOCHE, color: "#ffffff", fontFamily: "Helvetica", fontSize: 10, lineHeight: 1.45 },
  numero: { width: 30, height: 30, marginRight: 12, paddingTop: 7, borderRadius: 15, color: "#ffffff", fontFamily: "Helvetica-Bold", fontSize: 11, textAlign: "center" },
  titulo: { flex: 1, fontFamily: "Helvetica-Bold", fontSize: 19, lineHeight: 1.2 },
  parrafo: { marginBottom: 9 },
  caja: { marginTop: 8, padding: 16, borderRadius: 4, backgroundColor: SUAVE },
  negrita: { fontFamily: "Helvetica-Bold", fontSize: 11 },
});
/** Un color distinto por sección, de los de la marca que aguantan letra blanca. */
const TONOS = ["#0a57f5", "#c40f42", "#0b5b63", "#5b45c9", "#a34700", "#17693c"];
const LARGA = { day: "numeric", month: "long", year: "numeric" } as const;
const parrafos = (t: string) => t.split(/\n+/).map((x) => x.trim()).filter(Boolean);

function Parrafos({ texto }: { texto: string }) {
  return <>{parrafos(texto).map((t, i) => <Text key={i} style={p.parrafo}>{t}</Text>)}</>;
}
function Lista({ bloques, tono, numerada }: { bloques: (Bloque & { entrega?: string })[]; tono: string; numerada?: string }) {
  return (
    <>
      {bloques.map((b, i) => (
        <View key={i} wrap={false} style={{ marginBottom: 12, paddingLeft: 12, borderLeft: `2.5pt solid ${tono}` }}>
          <Text style={p.negrita}>{numerada ? `${numerada} ${i + 1}. ${b.titulo}` : b.titulo}</Text>
          {!!b.texto && <Text>{b.texto}</Text>}
          {!!b.entrega && <Text style={{ marginTop: 3, color: tono, fontFamily: "Helvetica-Bold", fontSize: 9 }}>{`Al terminar: ${b.entrega}`}</Text>}
        </View>
      ))}
    </>
  );
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export function PropuestaPDF({ quote, items, client, empresa, propuesta: x }: { quote: any; items: Renglon[]; client?: any; empresa: Empresa; propuesta: Propuesta }) {
  const plata = (n: number) => dinero(n, quote.currency || "COP");
  const logo = logoDe(empresa);
  const cliente = client?.name || "";
  const pagos = x.pagos.length ? x.pagos : pagosPara(quote.total);
  const dias = Math.max(0, diasHasta(quote.expiry_date) - diasHasta(quote.issue_date));
  const descuento = (quote.subtotal * (quote.discount || 0)) / 100;

  const secciones: [string, (tono: string) => React.ReactNode][] = [];
  if (x.resumen || x.oportunidad) {
    secciones.push(["Resumen", (tono) => (
      <>
        <Parrafos texto={x.resumen} />
        {!!x.oportunidad && (
          <View style={[p.caja, { borderLeft: `3pt solid ${tono}` }]} wrap={false}>
            <Text style={[p.negrita, { marginBottom: 4 }]}>La oportunidad</Text>
            <Text>{x.oportunidad}</Text>
          </View>
        )}
      </>
    )]);
  }
  if (x.problemas.length) secciones.push(["Lo que hoy cuesta tiempo y plata", (tono) => <Lista bloques={x.problemas} tono={tono} />]);
  if (x.solucion || x.modulos.length) secciones.push(["La solución", (tono) => <><Parrafos texto={x.solucion} /><Lista bloques={x.modulos} tono={tono} /></>]);
  if (x.no_incluye.length) {
    secciones.push(["Lo que no incluye", (tono) => (
      <>
        <Lista bloques={x.no_incluye} tono={tono} />
        <Text style={{ color: GRIS, fontSize: 9 }}>Cualquier necesidad que aparezca durante el proyecto y no esté descrita aquí se conversa y se cotiza antes de hacerla.</Text>
      </>
    )]);
  }
  if (x.fases.length) secciones.push(["Cómo lo construimos", (tono) => <Lista bloques={x.fases} tono={tono} numerada="Fase" />]);
  secciones.push(["La inversión", () => (
    <>
      <View style={{ flexDirection: "row", paddingBottom: 5, borderBottom: `1.5pt solid ${TINTA}`, color: GRIS, fontSize: 8.5 }}>
        <Text style={{ flex: 1 }}>Descripción</Text>
        <Text style={{ width: 44, textAlign: "right" }}>Cant.</Text>
        <Text style={{ width: 110, textAlign: "right" }}>Valor antes de IVA</Text>
      </View>
      {items.map((r, i) => (
        <View key={i} wrap={false} style={{ flexDirection: "row", paddingVertical: 7, borderBottom: `0.5pt solid ${LINEA}` }}>
          <Text style={{ flex: 1, paddingRight: 10 }}>{r.description}</Text>
          <Text style={{ width: 44, textAlign: "right" }}>{r.quantity}</Text>
          <Text style={{ width: 110, textAlign: "right", fontFamily: "Helvetica-Bold" }}>{plata(neto(r))}</Text>
        </View>
      ))}
      <View style={[s.totales, { width: 250 }]} wrap={false}>
        {[["Subtotal", quote.subtotal], ...(descuento ? [[`Descuento ${quote.discount}%`, -descuento]] : []), [items.some((r) => tasa(r.tax_id)) ? "IVA" : "IVA (no aplica)", quote.tax_total]].map(([r, v]) => (
          <View key={String(r)} style={s.linea}><Text style={{ color: GRIS }}>{r}</Text><Text>{plata(Number(v))}</Text></View>
        ))}
        <View style={s.total}>
          <Text style={{ color: SOL, fontFamily: "Helvetica-Bold", fontSize: 10 }}>Total</Text>
          <Text style={{ color: "#ffffff", fontFamily: "Helvetica-Bold", fontSize: 15, lineHeight: 1.1 }}>{plata(quote.total)}</Text>
        </View>
      </View>
      <View style={[p.caja, { marginTop: 18 }]} wrap={false}>
        <Text style={[p.negrita, { marginBottom: 4 }]}>Forma de pago</Text>
        {pagos.map((g) => (
          <View key={g.cuando} style={s.linea}><Text>{`${g.pct}% · ${g.cuando}`}</Text><Text style={{ fontFamily: "Helvetica-Bold" }}>{plata((quote.total * g.pct) / 100)}</Text></View>
        ))}
        {!!empresa.cuenta_pago && <Text style={{ marginTop: 6, color: GRIS, fontSize: 9 }}>{empresa.cuenta_pago}</Text>}
      </View>
      {!!quote.terms && <View style={{ marginTop: 14 }}><Text style={p.negrita}>Condiciones</Text><Text style={{ color: GRIS, fontSize: 9 }}>{quote.terms}</Text></View>}
    </>
  )]);
  if (x.valor) secciones.push(["Lo que cambia para la empresa", () => <Parrafos texto={x.valor} />]);
  secciones.push(["Siguientes pasos", (tono) => (
    <>
      <Lista
        tono={tono}
        bloques={[
          { titulo: "Resolver dudas", texto: `Revisamos la propuesta con su equipo y ajustamos lo que haga falta. Escríbanos a ${empresa.correo}${empresa.telefono ? ` o al ${empresa.telefono}` : ""}.` },
          { titulo: "Aprobar", texto: `Se firma este documento antes del ${verDia(quote.expiry_date, LARGA)}.` },
          { titulo: "Empezar", texto: "Con el primer pago se programa la reunión de inicio y se acuerda el calendario de entregas." },
        ]}
      />
      <View style={{ flexDirection: "row", gap: 40, marginTop: 54 }} wrap={false}>
        {[[empresa.representante || empresa.razon, empresa.representante ? empresa.razon : `NIT ${empresa.nit}`], [x.contacto || "Nombre y firma", cliente]].map(([n, d], i) => (
          <View key={i} style={{ flex: 1, paddingTop: 6, borderTop: `0.8pt solid ${TINTA}` }}>
            <Text style={p.negrita}>{n}</Text>
            <Text style={{ color: GRIS, fontSize: 9 }}>{d}</Text>
          </View>
        ))}
      </View>
    </>
  )]);

  return (
    <Document title={`${x.titulo || "Propuesta comercial"} · ${empresa.nombre}`} author={empresa.razon} language="es-CO">
      <Page size="LETTER" style={p.portada}>
        <View style={{ height: 792, paddingHorizontal: 48, paddingTop: 52, paddingBottom: 44, justifyContent: "space-between" }}>
          {/* eslint-disable-next-line jsx-a11y/alt-text -- es la de react-pdf, no la de HTML */}
          {logo ? <Image src={logo} style={[s.logo, { height: 52 }]} /> : <Text style={s.marca}>{empresa.nombre}</Text>}
          <View>
            <Text style={{ marginBottom: 12, color: SOL, fontFamily: "Helvetica-Bold", fontSize: 12 }}>Propuesta comercial</Text>
            <Text style={{ fontFamily: "Helvetica-Bold", fontSize: (x.titulo || "").length > 60 ? 27 : 34, lineHeight: 1.15 }}>{x.titulo || `Propuesta para ${cliente}`}</Text>
            <View style={{ flexDirection: "row", width: 210, height: 7, marginTop: 26 }}>{FRANJA.map((c) => <View key={c} style={{ flex: 1, backgroundColor: c }} />)}</View>
          </View>
          <View style={{ flexDirection: "row", gap: 24 }}>
            {[["Para", cliente, x.contacto], ["Código", quote.number, `Versión ${quote.version || 1}`], ["Fecha", verDia(quote.issue_date, LARGA), `Válida por ${dias} días`]].map(([r, a, b]) => (
              <View key={r} style={{ flex: 1 }}>
                <Text style={{ marginBottom: 3, color: "#b9bccb", fontSize: 8.5 }}>{r}</Text>
                <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 11 }}>{a}</Text>
                <Text style={{ color: "#d8dae4", fontSize: 9 }}>{b}</Text>
              </View>
            ))}
          </View>
        </View>
      </Page>
      <Page size="LETTER" style={p.hoja}>
        {secciones.map(([titulo, contenido], i) => {
          const tono = TONOS[i % TONOS.length];
          return (
            <View key={titulo} style={{ marginBottom: 26 }}>
              <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 12 }} wrap={false} minPresenceAhead={90}>
                <Text style={[p.numero, { backgroundColor: tono }]}>{i + 1}</Text>
                <Text style={p.titulo}>{titulo}</Text>
              </View>
              {contenido(tono)}
            </View>
          );
        })}
        <View style={[s.pie, { right: 48, left: 48 }]} fixed>
          <Text>{`${empresa.razon} · ${quote.number} · Confidencial`}</Text>
          <Text render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
/* eslint-enable @typescript-eslint/no-explicit-any */
