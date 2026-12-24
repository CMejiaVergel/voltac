/**
 * Lo que cambia entre Meet, Teams y Zoom: cómo se entra, cómo se sabe que ya
 * se está dentro y dónde aparecen los subtítulos.
 *
 * ESTE ES EL ARCHIVO QUE SE ROMPE. Las tres empresas cambian sus páginas sin
 * avisar. Si el asistente deja de entrar o de transcribir en una plataforma,
 * el arreglo está aquí y en ningún otro sitio.
 */

const boton = (page, re) => page.getByRole("button", { name: re }).first();
const visible = (loc) => loc.isVisible().catch(() => false);
async function pulsar(loc, ms = 1500) {
  try {
    await loc.click({ timeout: ms });
    return true;
  } catch {
    return false;
  }
}

/** Pulsa el primero que aparezca de una lista, durante un rato. */
async function pulsarAlguno(page, locs, ms) {
  const fin = Date.now() + ms;
  while (Date.now() < fin) {
    for (const l of locs) if ((await visible(l)) && (await pulsar(l))) return true;
    await page.waitForTimeout(500);
  }
  return false;
}

/** Para el mensaje de error: sin esto no hay forma de saber qué cambió en la página. */
const botonesVisibles = (page) =>
  page
    .getByRole("button")
    .evaluateAll((l) => l.map((b) => (b.getAttribute("aria-label") || b.innerText).trim().slice(0, 40)).filter(Boolean).slice(0, 12).join(" | "))
    .then((t) => t || "ninguno")
    .catch(() => "no se pudo leer");

const SIN_CUENTA = "El asistente no tiene sesión de Google y Meet no lo deja entrar. Inicia sesión con su cuenta: npm run cuenta";

const meet = {
  url: (e) => {
    const u = new URL(e);
    u.searchParams.set("hl", "es-419");
    return u.href;
  },
  async pedirEntrada(page, nombre) {
    // «Cambiar aquí» sale cuando la cuenta ya figura dentro, por ejemplo al volver tras una caída.
    const unirse = boton(page, /^(cambiar aquí|switch here|unirse ahora|solicitar unirse|pedir unirse|unirme ahora|join now|ask to join|participar)/i);
    const sinMicro = boton(page, /(continuar sin|continue without)/i);
    const fin = Date.now() + 45_000;
    while (Date.now() < fin) {
      if (await visible(sinMicro)) await pulsar(sinMicro);
      const campo = page.locator('input[type="text"]').first();
      if ((await visible(campo)) && !(await campo.inputValue().catch(() => "x"))) await campo.fill(nombre).catch(() => {});
      if ((await visible(unirse)) && (await unirse.isEnabled().catch(() => false)) && (await pulsar(unirse))) return;
      // Sin sesión, Meet pide elegir cuenta o rechaza a los invitados que entran con un navegador automatizado.
      if (new URL(page.url()).hostname === "accounts.google.com") throw new Error(SIN_CUENTA);
      if (await visible(page.getByText(/no puedes unirte a esta videollamada|you can't join this video call/i).first())) throw new Error(SIN_CUENTA);
      await page.waitForTimeout(700);
    }
    throw new Error(`No apareció el botón para unirse a Meet. Botones en pantalla: ${await botonesVisibles(page)}`);
  },
  /** Meet lo sacó de la antesala: está en la portada o en la pantalla de salida. */
  async perdido(page) {
    if (!/\/[a-z]{3}-[a-z]{4}-[a-z]{3}/.test(page.url())) return true;
    return visible(boton(page, /^(volver a unirse|rejoin)/i));
  },
  /* En la sala de espera ya salen «Abandonar la llamada» y el chat. Estos otros
     controles solo existen cuando de verdad lo admitieron. */
  dentro: async (page) =>
    (await visible(boton(page, /(salir de la llamada|abandonar la llamada|leave call)/i))) &&
    (await visible(boton(page, /(compartir pantalla|presentar ahora|levantar la mano|bajar la mano|subtítulos|share screen|present now|raise hand|lower hand|captions)/i))),
  rechazado: /(se rechazó tu solicitud|no se te permitió|denied your request|no puedes unirte a esta)/i,
  fin: /(saliste de la reunión|abandonaste la reunión|te quitaron de la reunión|la llamada finalizó|la reunión finalizó|you left the meeting|you've been removed|call has ended)/i,
  async subtitulos(page) {
    await pulsarAlguno(page, [boton(page, /^(entendido|got it)$/i)], 1500);
    const activar = boton(page, /^(activar (los )?subtítulos|turn on captions)/i);
    const menu = boton(page, /^(subtítulos y traducción|captions and translation)/i);
    const activos = () => visible(page.locator(this.leer.zona).first());
    const fin = Date.now() + 12_000;
    while (Date.now() < fin && !(await activos())) {
      // El botón directo o, desde 2026, dentro del menú «Subtítulos y traducción».
      if (!(await visible(activar)) && (await visible(menu))) await pulsar(menu);
      if (await pulsar(activar)) await page.waitForTimeout(1500);
      else await page.waitForTimeout(500);
    }
    // Último recurso: el atajo de teclado de Meet, que alterna los subtítulos.
    if (!(await activos())) await page.keyboard.press("c").catch(() => {});
  },
  leer: {
    zona: '[role="region"][aria-label*="ubt" i], [role="region"][aria-label*="aption" i]',
    bloque: ".nMcdL",
    nombre: ".NWpY1d",
    texto: ".ygicle",
    /* Los recuadros de vídeo y la lista de quienes están dentro. No basta con
       [data-participant-id]: también lo lleva quien espera a que lo admitan. */
    personas: '[data-tile-media-id], [role="region"][aria-label^="Colaboradores"] [data-participant-id], [role="region"][aria-label^="Contributors"] [data-participant-id]',
    // El número de arriba a la derecha. Cuenta a todos, también a quien no cabe en pantalla.
    total: '[aria-label^="Notificaciones y acciones de la función de llamadas"] *, [aria-label^="Call feature notifications"] *',
  },
};

const teams = {
  url: (e) => e,
  async pedirEntrada(page, nombre) {
    await pulsarAlguno(
      page,
      [
        page.locator('[data-tid="joinOnWeb"]'),
        boton(page, /(continuar en este explorador|unirse en este explorador|continue on this browser|join on this browser)/i),
        page.locator('[data-tid="prejoin-display-name-input"]'),
      ],
      30_000,
    );
    await pulsarAlguno(page, [boton(page, /(continuar sin audio ni vídeo|continuar sin audio o video|continue without audio or video)/i)], 8000);
    const campo = page.locator('[data-tid="prejoin-display-name-input"]');
    await campo.fill(nombre, { timeout: 30_000 }).catch(() => {});
    if (!(await pulsarAlguno(page, [page.locator("#prejoin-join-button"), boton(page, /^(unirse ahora|join now)/i)], 20_000)))
      throw new Error("No apareció el botón para unirse a Teams.");
  },
  dentro: (page) => visible(page.locator("#hangup-button, [data-tid='hangup-main-btn']").first()),
  rechazado: /(se ha rechazado|se denegó|you were denied|no one responded|nadie respondió)/i,
  fin: /(has salido de la reunión|saliste de la reunión|you left the meeting|you've been removed|te han quitado|la reunión ha finalizado|meeting has ended)/i,
  async subtitulos(page) {
    if (!(await pulsarAlguno(page, [page.locator("#callingButtons-showMoreBtn"), boton(page, /^(más|more)$/i)], 12_000))) return;
    const idioma = page.getByRole("menuitem", { name: /(idioma y voz|language and speech)/i }).first();
    if (await visible(idioma)) await pulsar(idioma);
    await pulsarAlguno(
      page,
      [page.locator("#closed-captions-button"), page.getByRole("menuitem", { name: /(subtítulos|captions)/i }).first()],
      8000,
    );
  },
  leer: {
    zona: '[data-tid="closed-caption-renderer-wrapper"], [data-tid="closed-captions-renderer"]',
    bloque: ".fui-ChatMessageCompact, .ui-chat__item",
    nombre: '[data-tid="author"]',
    texto: '[data-tid="closed-caption-text"]',
    personas: '[data-tid="participant-tile"], [data-stream-type="Video"][data-tid]',
  },
};

const zoom = {
  /** El enlace normal intenta abrir la aplicación; este entra directo al cliente web. */
  url: (e) => {
    const u = new URL(e);
    const id = u.pathname.match(/\/(?:j|s|wc\/join|wc)\/(\d+)/)?.[1];
    if (!id) return e;
    const pwd = u.searchParams.get("pwd");
    return `https://app.zoom.us/wc/${id}/join${pwd ? `?pwd=${encodeURIComponent(pwd)}` : ""}`;
  },
  async pedirEntrada(page, nombre) {
    await pulsarAlguno(page, [boton(page, /(continuar sin micrófono|continue without microphone)/i)], 8000);
    await page.locator("#input-for-name").fill(nombre, { timeout: 30_000 });
    if (!(await pulsarAlguno(page, [page.locator(".preview-join-button"), boton(page, /^(unirse|entrar|join)$/i)], 20_000)))
      throw new Error("No apareció el botón para unirse a Zoom.");
  },
  dentro: (page) => visible(page.locator('[aria-label="Leave"], [aria-label="Salir"], .footer__leave-btn').first()),
  rechazado: /(el anfitrión lo eliminó|has removed you|no le permitió)/i,
  fin: /(la reunión ha finalizado|finalizó la reunión|this meeting has been ended|meeting has ended|has been ended by host)/i,
  async subtitulos(page) {
    const cc = boton(page, /(mostrar subtítulos|show captions|subtítulos|live transcript)/i);
    if (await pulsarAlguno(page, [cc], 8000)) return;
    if (await pulsarAlguno(page, [boton(page, /^(más|more)/i)], 4000)) await pulsarAlguno(page, [cc, page.getByText(/(subtítulos|captions)/i).first()], 4000);
  },
  leer: {
    zona: "#live-transcription-subtitle, .live-transcription-subtitle__box, .lt-full-transcript__content",
    bloque: ".live-transcription-subtitle__item, .lt-full-transcript__item, #live-transcription-subtitle",
    nombre: ".lt-full-transcript__display-name",
    texto: ".lt-full-transcript__message, .live-transcription-subtitle__item",
    /* El subtítulo flotante de Zoom no dice quién habla: se toma del orador activo. */
    orador: ".speaker-active-container__video-frame .video-avatar__avatar-footer, .speaker-bar-container__video-frame--active .video-avatar__avatar-footer",
    personas: ".video-avatar__avatar-footer",
  },
};

export const plataformas = { meet, teams, zoom };

/**
 * Se ejecuta DENTRO de la página: devuelve los subtítulos y los nombres visibles.
 * Cada bloque recibe un identificador propio que dura lo que dure su elemento.
 */
export function leerPagina(sel) {
  const w = window;
  w.__voltac ??= { ids: new WeakMap(), n: 0 };
  const texto = (el) => (el?.innerText ?? "").trim();
  const bloques = [];
  const orador = sel.orador ? texto(document.querySelector(sel.orador)) : "";
  const vistos = new Set();
  for (const zona of document.querySelectorAll(sel.zona)) {
    const lista = zona.matches(sel.bloque) ? [zona] : [...zona.querySelectorAll(sel.bloque)];
    for (const b of lista) {
      if (vistos.has(b)) continue;
      vistos.add(b);
      let id = w.__voltac.ids.get(b);
      if (!id) w.__voltac.ids.set(b, (id = String(++w.__voltac.n)));
      const partes = [...b.querySelectorAll(sel.texto)];
      const t = partes.length ? partes.map(texto).join(" ") : texto(b);
      bloques.push({ id, hablante: texto(b.querySelector(sel.nombre)) || orador, texto: t });
    }
  }
  const personas = [...document.querySelectorAll(sel.personas)]
    .map((e) => (e.getAttribute("aria-label") || texto(e.querySelector(".notranslate:not(i, .google-symbols)")) || texto(e)).split("\n")[0].trim())
    .filter((n) => n && n.length < 80);
  const numeros = sel.total
    ? [...document.querySelectorAll(sel.total)].filter((e) => !e.children.length && /^\d+$/.test(e.textContent.trim())).map((e) => Number(e.textContent))
    : [];
  return { bloques, personas: [...new Set(personas)], total: numeros.length ? Math.max(...numeros) : null, conZona: Boolean(document.querySelector(sel.zona)) };
}
