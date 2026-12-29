import assert from "node:assert/strict";
import { test } from "node:test";
import { esperarAdmision, finPrevisto } from "../src/llamada.mjs";

const MIN = 60_000;
const INICIO = Date.parse("2026-12-28T10:59:20-05:00");
const reunion = { id: 58, inicia_en: "2026-12-28T11:00", duracion_min: 55 };

/** Un Meet de mentira con reloj propio: `caduca` es cada cuánto devuelve a la portada. */
function sala({ admite = Infinity, caduca = 11, rechaza = Infinity, otra = Infinity, cancela = Infinity, r = reunion } = {}) {
  let t = INICIO;
  let pedida = t;
  const min = () => (t - INICIO) / MIN;
  const v = { solicitudes: 1, estados: [], min };
  const fuera = () => (t - pedida) / MIN >= caduca;
  v.fin = esperarAdmision({
    reunion: r,
    page: { locator: () => ({ innerText: async () => (min() >= rechaza ? "Se rechazó tu solicitud para unirte" : "Espera") }) },
    p: { dentro: async () => min() >= admite && !fuera(), rechazado: /se rechazó tu solicitud/i, perdido: async () => fuera() },
    estado: async (...a) => v.estados.push(a),
    cancelado: () => min() >= cancela,
    hayOtra: () => min() >= otra,
    pedir: async () => (v.solicitudes++, (pedida = t)),
    espera: async (ms) => void (t += ms),
    ahora: () => t,
  });
  return v;
}

test("la hora de fin se calcula en hora de Colombia", () => {
  assert.equal(finPrevisto(reunion), Date.parse("2026-12-28T11:55:00-05:00"));
  assert.equal(finPrevisto({}), 0);
});

test("si lo admiten a los 40 minutos, entra, aunque Meet lo haya sacado por el camino", async () => {
  const s = sala({ admite: 40 });
  assert.equal(await s.fin, undefined);
  assert.ok(s.min() >= 40 && s.min() < 41);
  assert.equal(s.solicitudes, 4);
  assert.equal(s.estados.length, 1);
});

test("si nadie lo admite, espera hasta la hora de fin", async () => {
  const s = sala();
  await assert.rejects(s.fin, /antes de la hora de fin/);
  assert.ok(s.min() > 55 && s.min() < 57, String(s.min()));
});

test("una reunión larga no se corta por el número de solicitudes", async () => {
  const s = sala({ admite: 170, r: { ...reunion, duracion_min: 180 } });
  assert.equal(await s.fin, undefined);
  assert.ok(s.solicitudes > 10);
});

test("sin horario, o pasada la hora, espera el mínimo de 15 minutos", async () => {
  for (const r of [{ id: 1 }, { ...reunion, inicia_en: "2026-12-28T08:00" }]) {
    const s = sala({ r });
    await assert.rejects(s.fin, /hora de fin/);
    assert.ok(s.min() > 15 && s.min() < 16, String(s.min()));
  }
});

test("si lo rechazan o lo cancelan, no insiste", async () => {
  const a = sala({ rechaza: 5 });
  await assert.rejects(a.fin, /no admitió/);
  assert.equal(a.solicitudes, 1);
  const b = sala({ cancela: 5 });
  assert.equal((await b.fin).dentro, false);
});

test("cede el turno a otra reunión, pero no antes de 15 minutos", async () => {
  const s = sala({ otra: 5 });
  await assert.rejects(s.fin, /empezaba otra/);
  assert.ok(s.min() > 15 && s.min() < 16);
});

test("si lo sacan nada más pedir entrada, se rinde pronto", async () => {
  const s = sala({ caduca: 0.02 });
  await assert.rejects(s.fin, /varias veces/);
  assert.ok(s.solicitudes <= 4 && s.min() < 2);
});
