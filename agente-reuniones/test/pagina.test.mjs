import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium } from "playwright-core";
import { leerPagina, plataformas } from "../src/plataformas.mjs";

/**
 * Maquetas con la estructura conocida de cada plataforma. Comprueban que el
 * lector funciona, NO que Meet, Teams o Zoom sigan usando esa estructura: eso
 * solo se sabe entrando a una llamada real.
 */
const MAQUETAS = {
  meet: `<div role="region" aria-label="Subtítulos"><div class="nMcdL"><span class="NWpY1d">Ana</span><div class="ygicle">Hola a todos</div></div>
    <div class="nMcdL"><span class="NWpY1d">Luis</span><div class="ygicle">Buenos días</div></div></div>
    <div data-participant-id="1" data-tile-media-id="1"><i class="google-symbols notranslate">frame_person</i><span class="notranslate">Ana</span></div>
    <div aria-label="Notificaciones y acciones de la función de llamadas"><div><span>7</span></div></div>
    <div role="region" aria-label="Con riesgos potenciales 1"><div data-participant-id="3" aria-label="Quien espera"></div></div>
    <div role="region" aria-label="Colaboradores 2"><div data-participant-id="1" aria-label="Ana"></div><div data-participant-id="2" aria-label="Luis"></div></div>`,
  teams: `<div data-tid="closed-caption-renderer-wrapper"><div class="fui-ChatMessageCompact"><span data-tid="author">Ana</span><span data-tid="closed-caption-text">Hola a todos</span></div>
    <div class="fui-ChatMessageCompact"><span data-tid="author">Luis</span><span data-tid="closed-caption-text">Buenos días</span></div></div>`,
  zoom: `<div class="lt-full-transcript__content"><div class="lt-full-transcript__item"><span class="lt-full-transcript__display-name">Ana</span><div class="lt-full-transcript__message">Hola a todos</div></div>
    <div class="lt-full-transcript__item"><span class="lt-full-transcript__display-name">Luis</span><div class="lt-full-transcript__message">Buenos días</div></div></div>`,
};

test("lee nombre y texto en las tres plataformas", async () => {
  const nav = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const page = await nav.newPage();
    for (const [p, html] of Object.entries(MAQUETAS)) {
      await page.setContent(html);
      const uno = await page.evaluate(leerPagina, plataformas[p].leer);
      assert.deepEqual(uno.bloques.map((b) => [b.hablante, b.texto]), [["Ana", "Hola a todos"], ["Luis", "Buenos días"]], p);
      assert.equal(uno.conZona, true);
      assert.equal(uno.total, p === "meet" ? 7 : null);
      if (p === "meet") assert.deepEqual(uno.personas, ["Ana", "Luis"], "ni iconos ni gente en espera");
      const dos = await page.evaluate(leerPagina, plataformas[p].leer);
      assert.deepEqual(dos.bloques.map((b) => b.id), uno.bloques.map((b) => b.id), "los ids no pueden cambiar entre lecturas");
    }
  } finally {
    await nav.close();
  }
});

test("Meet: activa los subtítulos desde el menú y no los apaga si ya están", async () => {
  const nav = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const page = await nav.newPage();
    await page.setContent(`<button onclick="m.hidden=false">Subtítulos y traducción</button><div id="m" hidden>
      <button id="b" onclick="const on=b.innerText.startsWith('Desactivar');b.innerText=on?'Activar subtítulos':'Desactivar subtítulos';z.innerHTML=on?'':'<div role=region aria-label=Subtítulos>hola</div>'">Activar subtítulos</button></div><div id="z"></div>`);
    const zona = page.locator(plataformas.meet.leer.zona);
    await plataformas.meet.subtitulos(page);
    assert.equal(await zona.count(), 1);
    await plataformas.meet.subtitulos(page);
    assert.equal(await zona.count(), 1);
  } finally {
    await nav.close();
  }
});

test("Meet: entra aunque su cuenta ya figure en la llamada", async () => {
  const nav = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const page = await nav.newPage();
    await page.setContent('<button>Otras formas de unirte</button><button onclick="this.dataset.si=1">Cambiar aquí sin micrófono ni cámara</button>');
    await plataformas.meet.pedirEntrada(Object.assign(page, { url: () => "https://meet.google.com/x" }), "x");
    assert.equal(await page.locator("[data-si]").count(), 1);
  } finally {
    await nav.close();
  }
});

test("Meet: la sala de espera no cuenta como estar dentro", async () => {
  const nav = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const page = await nav.newPage();
    const espera = '<p>Espera a que un anfitrión de la reunión te agregue a la llamada</p><button>Más opciones</button><button aria-label="Abandonar la llamada">x</button><button>Chatear con todos</button>';
    await page.setContent(espera);
    assert.equal(await plataformas.meet.dentro(page), false);
    await page.setContent(espera + '<button aria-label="Levantar la mano (Ctrl + Alt + h)">x</button><button>Subtítulos y traducción</button>');
    assert.equal(await plataformas.meet.dentro(page), true);
  } finally {
    await nav.close();
  }
});

test("los enlaces se traducen al cliente web", () => {
  assert.equal(plataformas.zoom.url("https://us02web.zoom.us/j/123456?pwd=Ab.1"), "https://app.zoom.us/wc/123456/join?pwd=Ab.1");
  assert.match(plataformas.meet.url("https://meet.google.com/abc-defg-hij"), /hl=es-419/);
});
