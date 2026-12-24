import assert from "node:assert/strict";
import { createServer } from "node:http";
import { test } from "node:test";
import { aCuota, explicar } from "../src/claude.mjs";

test("lee el uso del plan y no inventa si cambia el formato", () => {
  const c = aCuota("You are using your subscription\n\nCurrent session: 19% used · 1h 51m of 5h · resets Dec 23, 10:30pm (America/Bogota)\nCurrent week (all models): 54% used · day 5 of 7 · resets Dec 26, 4pm (America/Bogota)");
  assert.deepEqual(c, { sesion: { usado: 19, reinicia: "Dec 23, 10:30pm" }, semana: { usado: 54, reinicia: "Dec 26, 4pm" } });
  assert.equal(aCuota("otra cosa"), null);
});

test("sin cupo, sin sesión o sin plan se espera; lo demás es un fallo", () => {
  for (const m of ["You've hit your limit · resets 10pm", "Claude usage limit reached", "You've hit your weekly limit", "API Error: 429", "Please run /login", "Your subscription is not active"])
    assert.equal(explicar(m).espera, true, m);
  assert.equal(explicar("prompt is too long: exceeds the context limit").espera, undefined);
});

test("si Claude no tiene cupo, el acta espera y se hace sola al volver", async () => {
  const estados = [];
  let estado = "procesando";
  let acta = null;
  let intentos = 0;
  const srv = createServer(async (req, res) => {
    let c = "";
    for await (const x of req) c += x;
    const d = JSON.parse(c);
    const a = req.url.split("/").pop();
    let r = {};
    if (a === "pulso") r = { entrar: [], ordenes: [], preguntas: [], actas: estado === "procesando" && !d.activas.includes(1) ? [{ id: 1 }] : [] };
    if (a === "leer") r = { reunion: { id: 1, estado }, segmentos: [] };
    if (a === "estado") estados.push([(estado = d.estado), d.detalle]);
    if (a === "acta") (acta = d.acta), (estado = "lista");
    res.end(JSON.stringify(r));
  });
  await new Promise((r) => srv.listen(0, r));
  const { config } = await import("../src/config.mjs");
  const { correrAgente } = await import("../src/agente.mjs");
  config.panel = `http://localhost:${srv.address().port}`;
  const cerebro = { redactarActa: async () => { if (++intentos < 3) throw explicar("You've hit your limit"); return { ok: 1 }; } };
  const tope = Date.now() + 15_000;
  await correrAgente({ asistir: null, cerebro, pausaActa: 50, hasta: () => acta || Date.now() > tope });
  srv.closeAllConnections();
  srv.close();
  assert.deepEqual(acta, { ok: 1 });
  assert.equal(intentos, 3);
  assert.equal(estados.length, 2);
  assert.ok(estados.every(([e, d]) => e === "procesando" && /transcripción está guardada/.test(d)));
});

test("apagar el servicio en plena reunión no la da por terminada", async () => {
  const estados = [];
  let entradas = 0;
  const srv = createServer(async (req, res) => {
    let c = "";
    for await (const x of req) c += x;
    const d = JSON.parse(c);
    const a = req.url.split("/").pop();
    if (a === "estado") estados.push(d.estado);
    res.end(JSON.stringify(a === "pulso" ? { entrar: d.activas.length ? [] : [{ id: 7, titulo: "x" }], ordenes: [], preguntas: [], actas: [] } : {}));
  });
  await new Promise((r) => srv.listen(0, r));
  const { config } = await import("../src/config.mjs");
  const { correrAgente } = await import("../src/agente.mjs");
  config.panel = `http://localhost:${srv.address().port}`;
  let apagado = false;
  const asistir = async (_r, { estado }) => {
    entradas++;
    await estado("sala_espera");
    apagado = true;
    throw new Error("Target page, context or browser has been closed");
  };
  const tope = Date.now() + 5000;
  await correrAgente({ asistir, cerebro: {}, cerrando: () => apagado, hasta: () => Date.now() > tope });
  srv.closeAllConnections();
  srv.close();
  assert.deepEqual(estados, ["sala_espera"]);
  assert.equal(entradas, 1);
});
