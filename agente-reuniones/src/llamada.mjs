import { chromium } from "playwright-core";
import { PERFIL, config } from "./config.mjs";
import { Consolidador } from "./subtitulos.mjs";
import { leerPagina, plataformas } from "./plataformas.mjs";

const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Una presencia en una llamada: entra, espera a que lo admitan, lee subtítulos
 * y sale. No sabe nada de Claude ni del panel; avisa por los manejadores.
 *
 * No escucha audio. Los subtítulos los calcula la propia plataforma, que ya
 * sabe quién habla en cada momento: salen gratis, con nombre y sin cargar este
 * equipo, donde transcribir en local a la vez que corre la reunión no cabe.
 */
export async function asistir(reunion, { estado, segmentos, personas, segundo, cancelado }) {
  const p = plataformas[reunion.plataforma];
  const ctx = await chromium.launchPersistentContext(PERFIL, {
    channel: "chrome",
    headless: false,
    viewport: null,
    locale: "es-419",
    /* Sin sonido: si no, la reunión se oiría dos veces y el micrófono del dueño
       la devolvería a la llamada. No se conceden micrófono ni cámara. */
    args: ["--mute-audio", "--window-size=1100,760"],
  });
  try {
    const page = ctx.pages()[0] ?? (await ctx.newPage());
    await estado("entrando");
    await page.goto(p.url(reunion.enlace), { waitUntil: "domcontentloaded", timeout: 60_000 });
    await p.pedirEntrada(page, config.nombre);

    const limite = Date.now() + config.esperaSalaMin * 60_000;
    let avisado = false;
    while (!(await p.dentro(page))) {
      if (cancelado()) return { motivo: "Se canceló antes de entrar", dentro: false };
      const cuerpo = await page.locator("body").innerText().catch(() => "");
      if (p.rechazado.test(cuerpo)) throw new Error("El anfitrión no admitió al asistente.");
      if (Date.now() > limite) throw new Error(`Nadie admitió al asistente en ${config.esperaSalaMin} minutos.`);
      if (!avisado) {
        avisado = true;
        await estado("sala_espera", "Esperando a que lo admitan en la reunión");
      }
      await dormir(1500);
    }

    await estado("en_curso");
    await p.subtitulos(page);

    const cons = new Consolidador(Date.now().toString(36), segundo);
    let soloDesde = null;
    let huboGente = false;
    let sinZonaDesde = Date.now();
    let avisoSubtitulos = false;
    let fuera = 0;

    while (!cancelado()) {
      if (page.isClosed()) return { motivo: "Se cerró la ventana", dentro: true };
      const v = await page.evaluate(leerPagina, p.leer).catch(() => null);
      if (v) {
        const cambios = cons.recibir(v.bloques);
        if (cambios.length) segmentos(cambios);
        personas(v.personas);

        // Sin subtítulos no hay transcripción: se reintenta y se dice en el panel.
        if (v.conZona) {
          sinZonaDesde = Date.now();
          if (avisoSubtitulos) await estado("en_curso");
          avisoSubtitulos = false;
        } else if (Date.now() - sinZonaDesde > 60_000) {
          sinZonaDesde = Date.now();
          if (!avisoSubtitulos) await estado("en_curso", "No veo subtítulos. Puede que el anfitrión los tenga desactivados.");
          avisoSubtitulos = true;
          await p.subtitulos(page);
        }

        if (v.personas.length > 1) {
          huboGente = true;
          soloDesde = null;
        } else if (huboGente && !v.bloques.length) {
          soloDesde ??= Date.now();
          if (Date.now() - soloDesde > config.soloMin * 60_000) return { motivo: "Se quedó solo", dentro: true };
        }
      }

      // Dos comprobaciones seguidas: los controles se ocultan un instante al redibujar.
      if (await p.dentro(page)) fuera = 0;
      else {
        const cuerpo = await page.locator("body").innerText().catch(() => "");
        if (p.fin.test(cuerpo) || ++fuera > 20) return { motivo: "La reunión terminó", dentro: true };
      }
      await dormir(900);
    }
    return { motivo: "Se pidió salir desde el panel", dentro: true };
  } finally {
    await ctx.close().catch(() => {});
  }
}
