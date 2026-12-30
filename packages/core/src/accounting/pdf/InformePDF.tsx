import React from "react";
import { Document, Image, Page, Text, View } from "@react-pdf/renderer";
import { hoy, verDia } from "../../fechas";
import type { HojaInforme } from "../archivos";
import type { ColumnaInforme } from "../catalogo";
import type { Empresa } from "../empresa";
import { FRANJA, GRIS, LINEA, NOCHE, SOL, SUAVE, TINTA, logoDe, s } from "./VoltacPDF";

const numero = (v: unknown, c: ColumnaInforme) => {
  if (v === null || v === undefined || v === "") return "";
  if (c.tipo === "texto") return String(v);
  if (c.tipo === "fecha") return verDia(String(v), { day: "2-digit", month: "2-digit", year: "numeric" });
  const n = Number(v).toLocaleString("es-CO", { maximumFractionDigits: c.tipo === "plata" ? 0 : 2 });
  // Entre paréntesis, como se escriben los negativos en un estado financiero.
  return c.tipo === "pct" ? `${n}%` : Number(v) < 0 ? `(${n.replace("-", "")})` : n;
};

/** Cualquier informe en papel. Con más de seis columnas va acostado. */
export function InformePDF({ hoja, empresa, firmas }: { hoja: HojaInforme; empresa: Empresa; firmas: boolean }) {
  const acostado = hoja.columnas.length > 5;
  const chica = hoja.columnas.length > 9 ? 6 : acostado ? 7 : 8.5;
  const logo = logoDe(empresa);
  const celda = (c: ColumnaInforme) => ({ flexGrow: c.ancho, flexBasis: 0, paddingHorizontal: 3, textAlign: (["texto", "fecha"].includes(c.tipo) ? "left" : "right") as "left" | "right" });
  return (
    <Document title={`${hoja.titulo} · ${empresa.nombre}`} author={empresa.razon} language="es-CO">
      <Page size="LETTER" orientation={acostado ? "landscape" : "portrait"} style={[s.hoja, { fontSize: chica }]}>
        <View style={[s.cabeza, { paddingVertical: 16 }]}>
          {/* eslint-disable-next-line jsx-a11y/alt-text -- es la de react-pdf, no la de HTML */}
          {logo ? <Image src={logo} style={[s.logo, { height: 36 }]} /> : <Text style={s.marca}>{empresa.nombre}</Text>}
          <View style={{ alignItems: "flex-end" }}>
            <Text style={[s.tipo, { fontSize: 16 }]}>{hoja.titulo}</Text>
            <Text style={[s.numero, { fontSize: 9 }]}>{hoja.periodo}</Text>
          </View>
        </View>
        <View style={s.franja}>{FRANJA.map((c) => <View key={c} style={{ flex: 1, backgroundColor: c }} />)}</View>
        <View style={{ paddingHorizontal: 30, paddingTop: 16 }}>
          <Text style={{ marginBottom: 10, color: GRIS, fontSize: 8 }}>{`${hoja.empresa} · Cifras en pesos colombianos`}</Text>
          <View style={{ flexDirection: "row", paddingBottom: 4, borderBottom: `1.2pt solid ${TINTA}`, color: GRIS }} fixed>
            {hoja.columnas.map((c) => <Text key={c.id} style={celda(c)}>{c.titulo}</Text>)}
          </View>
          {hoja.filas.map((f, i) => (
            <View
              key={i}
              wrap={false}
              minPresenceAhead={f._tipo === "titulo" ? 40 : 0}
              style={[
                { flexDirection: "row", paddingVertical: acostado ? 2.5 : 3.5, borderBottom: `0.4pt solid ${LINEA}` },
                f._tipo ? { fontFamily: "Helvetica-Bold" } : {},
                f._tipo === "titulo" ? { paddingTop: 10, borderBottom: 0 } : {},
                f._tipo === "subtotal" ? { backgroundColor: SUAVE } : {},
                f._tipo === "total" ? { backgroundColor: NOCHE, color: SOL } : {},
              ]}
            >
              {hoja.columnas.map((c) => (
                <Text key={c.id} style={[celda(c), c.id === "nombre" && f._nivel ? { paddingLeft: 3 + f._nivel * 8 } : {}]}>{f._tipo === "titulo" && c.tipo !== "texto" ? "" : numero(f[c.id], c)}</Text>
              ))}
            </View>
          ))}
          {!hoja.filas.length && <Text style={{ paddingVertical: 14, color: GRIS }}>No hay nada en este periodo.</Text>}
          {(hoja.notas ?? []).map((n) => <Text key={n} style={{ marginTop: 8, color: GRIS, fontSize: 7.5 }}>{n}</Text>)}
          {firmas && (
            <View style={{ flexDirection: "row", gap: 40, marginTop: 56 }} wrap={false}>
              {[
                [empresa.representante || "Representante legal", empresa.representante ? `Representante legal${empresa.representante_documento ? ` · C.C. ${empresa.representante_documento}` : ""}` : ""],
                [empresa.contador || "Contador público", empresa.contador ? `Contador público${empresa.contador_tarjeta ? ` · T.P. ${empresa.contador_tarjeta}` : ""}` : ""],
              ].map(([n, c]) => (
                <View key={n} style={{ flex: 1, paddingTop: 5, borderTop: `0.8pt solid ${TINTA}` }}>
                  <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 8.5 }}>{n}</Text>
                  <Text style={{ color: GRIS, fontSize: 7.5 }}>{c}</Text>
                </View>
              ))}
            </View>
          )}
        </View>
        <View style={[s.pie, { top: acostado ? 568 : 748, right: 30, left: 30 }]} fixed>
          <Text>{`${empresa.razon} · NIT ${empresa.nit} · Generado el ${verDia(hoy())}`}</Text>
          <Text render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
