import assert from "node:assert/strict";
import { test } from "node:test";
import { aCuota, armarMensaje, explicar, leerLinea } from "../src/claude.mjs";

test("lee la cuota", () => {
  const c = aCuota("Current session: 41% used · resets Dec 29, 7:30pm (America/Bogota)\nCurrent week (all models): 50% used · resets Jan 2, 4pm (America/Bogota)");
  assert.deepEqual([c.sesion.usado, c.sesion.reinicia, c.semana.usado], [41, "Dec 29, 7:30pm", 50]);
  assert.equal(aCuota("nada"), null);
});
test("entiende las líneas de Claude Code", () => {
  assert.equal(leerLinea({ type: "stream_event", event: { type: "content_block_delta", delta: { type: "text_delta", text: "ho" } } }).texto, "ho");
  assert.equal(leerLinea({ type: "stream_event", event: { type: "content_block_start", content_block: { type: "tool_use", name: "mcp__panel__clientes" } } }).herramienta, "clientes");
  assert.ok(leerLinea({ type: "result", subtype: "error_max_turns" }).fin.mal);
  assert.equal(leerLinea({ type: "result", subtype: "success", result: "x", usage: { input_tokens: 2, cache_read_input_tokens: 3, output_tokens: 1 } }).fin.entrada, 5);
});
test("la pregunta va separada de lo anterior", () => assert.match(armarMensaje({ pregunta: "hola", contexto: "antes", ahora: "hoy" }), /<conversacion_anterior>\nantes[\s\S]*<pregunta>\nhola/));
test("explica el límite", () => assert.match(explicar("You've hit your session limit"), /límite/));
