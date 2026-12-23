import assert from "node:assert/strict";
import { test } from "node:test";
import ical from "node-ical";
import { eventosDe } from "../src/calendario.mjs";
import { aJson } from "../src/claude.mjs";
import { normalizarActa, normalizarAnalisis, paraPregunta } from "../src/cerebro.mjs";
import { Consolidador } from "../src/subtitulos.mjs";

/** Reproduce lo que ve el panel: el último valor de cada clave, en orden. */
function reproducir(pasos) {
  const c = new Consolidador("t", () => 0);
  const final = new Map();
  for (const p of pasos) for (const s of c.recibir(p)) final.set(s.clave, s);
  return [...final.values()];
}
const b = (id, hablante, texto) => ({ id, hablante, texto });

test("una frase que crece y se corrige queda en un solo trozo", () => {
  const r = reproducir([[b("1", "Ana", "Hola")], [b("1", "Ana", "Hola a todo")], [b("1", "Ana", "Hola a todos, buenos días.")]]);
  assert.equal(r.length, 1);
  assert.equal(r[0].texto, "Hola a todos, buenos días.");
});

test("lo que no cambia no se reenvía", () => {
  const c = new Consolidador("t", () => 0);
  assert.equal(c.recibir([b("1", "Ana", "Hola a todos")]).length, 1);
  assert.equal(c.recibir([b("1", "Ana", "Hola a todos")]).length, 0);
});

test("un turno largo con el principio borrado de pantalla no pierde ni repite texto", () => {
  const palabras = Array.from({ length: 400 }, (_, i) => `palabra${i}${i % 12 === 11 ? "." : ""}`);
  const pasos = [];
  for (let n = 5; n <= 400; n += 5) pasos.push([b("1", "Ana", palabras.slice(Math.max(0, n - 60), n).join(" "))]);
  const r = reproducir(pasos);
  assert.ok(r.length > 3);
  assert.equal(r.map((s) => s.texto).join(" "), palabras.join(" "));
});

test("el mismo elemento reutilizado para otro turno abre un trozo nuevo", () => {
  const r = reproducir([[b("1", "Ana", "Entonces cerramos el tema del presupuesto.")], [b("1", "Luis", "Yo quería hablar de otra cosa distinta.")]]);
  assert.deepEqual(r.map((s) => s.hablante), ["Ana", "Luis"]);
});

test("detecta corrección, recorte y cambio de turno", () => {
  const dos = (x, y) => reproducir([[b("1", "Ana", x)], [b("1", "Ana", y)]]).map((t) => t.texto);
  assert.deepEqual(dos("vamos a ver el informe de ayer", "vamos a ver el informe de hoy"), ["vamos a ver el informe de hoy"]);
  assert.deepEqual(dos("uno dos tres cuatro cinco seis siete ocho", "cuatro cinco seis siete ocho nueve diez"), ["uno dos tres cuatro cinco seis siete ocho nueve diez"]);
  assert.equal(dos("uno dos tres cuatro cinco seis siete", "esto no tiene nada que ver con lo otro").length, 2);
  assert.equal(dos("vamos a revisar lo de la bodega y después si queda tiempo hablamos de otra cosa de acuerdo", "si de acuerdo").length, 2);
});

test("Meet cambia mayúsculas y puntos mientras transcribe: no se repite nada", () => {
  // Secuencia tomada de una llamada real de Meet.
  const r = reproducir(
    [
      "los despachos de la bodega de Mamonal el retraso nos cuesta 8 millones de pesos al mes",
      "Los despachos de la bodega de Mamonal el retraso nos cuesta 8 millones de pesos al mes contando las horas.",
      "los despachos de la bodega de Mamonal el retraso nos cuesta 8 millones de pesos al mes contando las horas extra y las devoluciones Pro",
      "Los despachos de la bodega de Mamonal el retraso nos cuesta 8 millones de pesos al mes contando las horas extra y las devoluciones propongo arrancar.",
      "De la bodega de Mamonal, el retraso nos cuesta 8 millones de pesos al mes contando las horas extra y las devoluciones. Propongo arrancar con un piloto",
    ].map((t) => [b("1", "Ana", t)]),
  );
  assert.equal(r.length, 1);
  assert.equal(r[0].texto, "Los despachos De la bodega de Mamonal, el retraso nos cuesta 8 millones de pesos al mes contando las horas extra y las devoluciones. Propongo arrancar con un piloto");
});

test("un turno largo con correcciones constantes conserva cada palabra una sola vez", () => {
  // Texto que nunca se repite, con mayúsculas y puntos que bailan y una palabra provisional al final.
  const palabras = Array.from({ length: 600 }, (_, i) => (i % 4 === 0 ? "de" : `p${i}`));
  const pasos = [];
  for (let n = 3; n <= 600; n += 3) {
    const v = palabras.slice(Math.max(0, n - 90), n).map((p, i) => ((i + n) % 7 === 0 ? p.toUpperCase() : p) + ((i * n) % 11 === 0 ? "." : ""));
    pasos.push([b("1", "Ana", [...v, ...(n < 600 ? ["provisional"] : [])].join(" "))]);
  }
  const limpio = reproducir(pasos).map((s) => s.texto).join(" ").toLowerCase().replace(/\./g, "").split(" ");
  assert.deepEqual(limpio, palabras);
});

const ICS = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:x
BEGIN:VEVENT
UID:suelta
DTSTART:20270105T150000Z
DTEND:20270105T154500Z
SUMMARY:Cliente
DESCRIPTION:Ver propuesta
X-GOOGLE-CONFERENCE:https://meet.google.com/abc-defg-hij
END:VEVENT
BEGIN:VEVENT
UID:serie
DTSTART:20270104T140000Z
DTEND:20270104T143000Z
RRULE:FREQ=WEEKLY;COUNT=3
SUMMARY:Semanal
LOCATION:https://us02web.zoom.us/j/123456789?pwd=AbC
END:VEVENT
BEGIN:VEVENT
UID:sin
DTSTART:20270105T150000Z
DTEND:20270105T160000Z
SUMMARY:Almuerzo
END:VEVENT
BEGIN:VEVENT
UID:cancelada
STATUS:CANCELLED
DTSTART:20270105T150000Z
DTEND:20270105T160000Z
SUMMARY:No va
LOCATION:https://teams.microsoft.com/l/meetup-join/19%3ax
END:VEVENT
END:VCALENDAR`.replace(/\n/g, "\r\n");

test("el calendario deja solo videollamadas vivas, en hora de Colombia", () => {
  const e = eventosDe(ical.sync.parseICS(ICS), new Date("2027-01-01T00:00:00Z"), new Date("2027-01-31T00:00:00Z"));
  const suelta = e.find((x) => x.uid === "suelta");
  assert.equal(suelta?.inicia_en, "2027-01-05T10:00");
  assert.equal(suelta.duracion_min, 45);
  assert.equal(suelta.enlace, "https://meet.google.com/abc-defg-hij");
  const serie = e.filter((x) => x.uid.startsWith("serie#"));
  assert.equal(serie.length, 3);
  assert.equal(new Set(serie.map((x) => x.uid)).size, 3);
  assert.equal(e.length, 4);
});

test("una respuesta de Claude incompleta no rompe el panel", () => {
  assert.deepEqual(aJson('```json\n{"a":1}\n```'), { a: 1 });
  const v = normalizarAnalisis({ recomendaciones: [{ tipo: "raro", texto: "x" }, { texto: "" }] });
  assert.equal(v.recomendaciones.length, 1);
  assert.equal(v.recomendaciones[0].tipo, "proponer");
  const a = normalizarActa({ resumen_ejecutivo: "x", pendientes: [{ descripcion: "y", fecha: "el viernes" }] });
  assert.equal(a.pendientes[0].fecha, null);
  assert.throws(() => normalizarActa({}));
});

test("una reunión larga se recorta conservando lo que se pregunta", () => {
  const s = Array.from({ length: 1000 }, (_, i) => ({ hablante: "Ana", segundo: i, texto: `relleno número ${i} `.repeat(6) }));
  s[50].texto = "El presupuesto aprobado son cuarenta millones";
  const r = paraPregunta(s, "¿cuál era el presupuesto?");
  assert.ok(r.includes(s[50]) && r.includes(s[999]) && r.length < 700);
});
