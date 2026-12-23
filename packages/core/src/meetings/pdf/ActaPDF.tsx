import * as React from "react";
import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { PLATAFORMA_ETIQUETA, type Compromiso, type Reunion } from "../tipos";

/**
 * Acta de reunión con el formato de documentos de Voltac.
 *
 * Mismos colores, cabecera y pie que `accounting/pdf/VoltacPDF.tsx`. A
 * diferencia de una factura, un acta ocupa varias páginas: la cabecera grande
 * va solo en la primera y el pie, con la paginación, en todas.
 */
const C = {
  azul: "#2563eb", oscuro: "#0a0f1e", claro: "#60a5fa", fondo: "#f0f4ff",
  gris: "#64748b", linea: "#e2e8f0", blanco: "#ffffff",
};

const s = StyleSheet.create({
  page: { backgroundColor: C.blanco, fontFamily: "Helvetica", fontSize: 9.5, color: C.oscuro, paddingTop: 32, paddingBottom: 56 },
  cabecera: { backgroundColor: C.oscuro, marginTop: -32, paddingHorizontal: 36, paddingVertical: 22, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  marca: { fontSize: 20, fontFamily: "Helvetica-Bold", color: C.blanco, letterSpacing: 3 },
  lema: { fontSize: 7, color: C.claro, letterSpacing: 1, marginTop: 3 },
  tipo: { fontSize: 15, fontFamily: "Helvetica-Bold", color: C.claro, textAlign: "right" },
  numero: { fontSize: 9, color: C.blanco, marginTop: 3, textAlign: "right" },
  barra: { height: 4, backgroundColor: C.azul, marginBottom: 20 },
  cuerpo: { paddingHorizontal: 36 },
  titulo: { fontSize: 17, fontFamily: "Helvetica-Bold", marginBottom: 12 },
  datos: { flexDirection: "row", backgroundColor: C.fondo, borderRadius: 6, padding: 12, marginBottom: 6 },
  dato: { flex: 1, paddingRight: 8 },
  etiqueta: { fontSize: 7, color: C.gris, fontFamily: "Helvetica-Bold", textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 5 },
  valor: { fontSize: 9.5, fontFamily: "Helvetica-Bold" },
  h2: { fontSize: 11.5, fontFamily: "Helvetica-Bold", color: C.azul, marginTop: 18, marginBottom: 6 },
  h3: { fontSize: 10, fontFamily: "Helvetica-Bold", marginBottom: 3 },
  /* Sin `lineHeight` a propósito, aquí y en todo el archivo: react-pdf lo vuelve
     a multiplicar cada vez que reparte el documento en páginas, y un acta larga
     acaba con los renglones separados y el pie tapando la hoja. */
  p: {},
  vineta: { flexDirection: "row", marginBottom: 3 },
  punto: { width: 12, color: C.azul, fontFamily: "Helvetica-Bold" },
  th: { flexDirection: "row", backgroundColor: C.oscuro, borderRadius: 4, paddingVertical: 6, paddingHorizontal: 8 },
  thT: { fontSize: 7.5, color: C.blanco, fontFamily: "Helvetica-Bold" },
  tr: { flexDirection: "row", paddingVertical: 6, paddingHorizontal: 8, borderBottomWidth: 0.5, borderBottomColor: C.linea },
  pie: { position: "absolute", bottom: 0, left: 0, right: 0, height: 32, backgroundColor: C.oscuro, paddingHorizontal: 36, paddingVertical: 11, flexDirection: "row", justifyContent: "space-between" },
  pieT: { fontSize: 7, color: C.claro },
});

/** Helvetica incrustada solo cubre Latin-1: una flecha o un emoji saldrían como basura. */
const limpio = (t: unknown) =>
  String(t ?? "")
    .replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, "-").replace(/…/g, "...")
    .replace(/→/g, "->").replace(/•/g, "-")
    .replace(/[^\n\x20-\x7e\xa0-\xff]/g, "");

const fechaLarga = (iso: string) =>
  new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString("es-CO", {
    day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
  });

/** El título viaja pegado a su primer elemento: nunca queda solo al final de una página. */
function Seccion({ titulo, items }: { titulo: string; items: React.ReactElement[] }) {
  if (!items.length) return null;
  return (
    <View>
      <View wrap={false}>
        <Text style={s.h2}>{titulo}</Text>
        {items[0]}
      </View>
      {items.slice(1)}
    </View>
  );
}

function Lista({ titulo, items }: { titulo: string; items?: string[] }) {
  return (
    <Seccion
      titulo={titulo}
      items={(items ?? []).map((i, k) => (
        <View key={k} style={s.vineta} wrap={false}>
          <Text style={s.punto}>-</Text>
          <Text style={[s.p, { flex: 1 }]}>{limpio(i)}</Text>
        </View>
      ))}
    />
  );
}

function Tabla({ titulo, columnas, filas }: { titulo: string; columnas: { t: string; w: number }[]; filas: string[][] }) {
  const fila = (f: string[], i: number) => (
    <View key={i} style={[s.tr, i % 2 ? { backgroundColor: C.fondo } : {}]} wrap={false}>
      {f.map((v, k) => (
        <Text key={k} style={{ flex: columnas[k].w, paddingRight: 8, fontSize: 9, fontFamily: k ? "Helvetica" : "Helvetica-Bold" }}>
          {limpio(v)}
        </Text>
      ))}
    </View>
  );
  if (!filas.length) return null;
  const cabeza = (
    <View key="cabeza">
      <View style={s.th}>
        {columnas.map((c) => <Text key={c.t} style={[s.thT, { flex: c.w, paddingRight: 8 }]}>{c.t}</Text>)}
      </View>
      {fila(filas[0], 0)}
    </View>
  );
  return <Seccion titulo={titulo} items={[cabeza, ...filas.slice(1).map((f, i) => fila(f, i + 1))]} />;
}

export function ActaPDF({ reunion, compromisos }: { reunion: Reunion; compromisos: Compromiso[] }) {
  const a = reunion.acta!;
  const inicio = reunion.iniciada_en ?? reunion.inicia_en;
  const horas = `${inicio.slice(11, 16)}${reunion.terminada_en ? ` a ${reunion.terminada_en.slice(11, 16)}` : ""}`;

  return (
    <Document title={`Acta: ${reunion.titulo}`} author="Voltac Systems" language="es-CO">
      <Page size="A4" style={s.page}>
        <View style={s.cabecera}>
          <View>
            <Text style={s.marca}>VOLTAC SYSTEMS</Text>
            <Text style={s.lema}>IA · Automatización · Software a Medida</Text>
          </View>
          <View>
            <Text style={s.tipo}>ACTA DE REUNIÓN</Text>
            <Text style={s.numero}>AR-{inicio.slice(0, 4)}-{String(reunion.id).padStart(4, "0")}</Text>
          </View>
        </View>
        <View style={s.barra} />

        <View style={s.cuerpo}>
          <Text style={s.titulo}>{limpio(reunion.titulo)}</Text>
          <View style={s.datos}>
            {[
              ["Fecha", fechaLarga(inicio)],
              ["Hora", horas],
              ["Plataforma", PLATAFORMA_ETIQUETA[reunion.plataforma]],
              ["Participantes", String(a.participantes?.length ?? 0)],
            ].map(([k, v]) => (
              <View key={k} style={s.dato}>
                <Text style={s.etiqueta}>{k}</Text>
                <Text style={s.valor}>{v}</Text>
              </View>
            ))}
          </View>

          <Text style={s.h2}>Propósito</Text>
          <Text style={s.p}>{limpio(a.proposito)}</Text>
          <Text style={s.h2} minPresenceAhead={40}>Resumen ejecutivo</Text>
          <Text style={s.p}>{limpio(a.resumen_ejecutivo)}</Text>
          <Lista titulo="Objetivos" items={a.objetivos} />
          <Tabla
            titulo="Participantes y aportes"
            columnas={[{ t: "Nombre", w: 2 }, { t: "Rol", w: 2 }, { t: "Qué aportó", w: 5 }]}
            filas={(a.participantes ?? []).map((p) => [p.nombre, p.rol, p.aportes])}
          />
          <Seccion
            titulo="Temas tratados"
            items={(a.temas ?? []).map((t, i) => (
              <View key={i} style={{ marginBottom: 8 }} wrap={limpio(t.desarrollo).length > 2500}>
                <Text style={s.h3}>{limpio(t.titulo)}</Text>
                <Text style={s.p}>{limpio(t.desarrollo)}</Text>
              </View>
            ))}
          />
          <Lista titulo="Puntos clave" items={a.puntos_clave} />
          <Lista titulo="Decisiones" items={a.decisiones} />
          <Lista titulo="Hitos" items={a.hitos} />
          <Tabla
            titulo="Pendientes y compromisos"
            columnas={[{ t: "Pendiente", w: 5 }, { t: "Responsable", w: 2 }, { t: "Fecha", w: 2 }]}
            filas={compromisos.map((c) => [
              c.descripcion + (c.hecho ? " (hecho)" : ""),
              c.responsable ?? "Sin asignar",
              c.fecha ? fechaLarga(c.fecha) : "Sin fecha",
            ])}
          />
          <Lista titulo="Próximos pasos" items={a.proximos_pasos} />
        </View>

        <View style={s.pie} fixed>
          <Text style={s.pieT}>contacto@voltac.com.co · voltac.com.co</Text>
          <Text style={s.pieT}>Acta redactada con IA a partir de la transcripción</Text>
          <Text style={s.pieT} render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
