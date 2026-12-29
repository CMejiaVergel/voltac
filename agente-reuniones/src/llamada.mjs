import { config } from "./config.mjs";
import { abrirChrome } from "./navegador.mjs";
import { Consolidador } from "./subtitulos.mjs";
import { leerPagina, plataformas } from "./plataformas.mjs";

const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

/** Hora de fin prevista, en milisegundos. Sin horario conocido, cero. */
export const finPrevisto = (r) => (r.inicia_en ? Date.parse(`${r.inicia_en}:00-05:00`) + (r.duracion_min ?? 0) * 60_000 : 0);

/**
 * Espera en la sala hasta que lo admitan. Vuelve sin nada cuando ya está dentro.
 *
 * Pide entrada hasta la hora de fin de la reunión, y como mínimo
 * ESPERA_SALA_MIN. Meet caduca cada solicitud a los once minutos más o menos y
 * lo devuelve a la portada: entonces se vuelve a pedir. Se rinde antes si lo
 * rechazan, si lo sacan varias veces seguidas nada más pedir, o si pasado el
 * mínimo empieza otra reunión, porque solo puede estar en una.
 */
export async function esperarAdmision({ page, p, reunion, estado, cancelado, hayOtra, pedir, espera = dormir, ahora = Date.now }) {
  const minimo = ahora() + config.esperaSalaMin * 60_000;
  const limite = Math.max(minimo, finPrevisto(reunion));
  let avisado = false;
  let seguidas = 0;
  let pedida = ahora();
  while (!(await p.dentro(page))) {
    if (cancelado()) return { motivo: "Se canceló antes de entrar", dentro: false };
    const cuerpo = await page.locator("body").innerText().catch(() => "");
    if (p.rechazado.test(cuerpo)) throw new Error("El anfitrión no admitió al asistente.");
    if (ahora() > limite) throw new Error("Nadie admitió al asistente antes de la hora de fin.");
    if (ahora() > minimo && hayOtra()) throw new Error("Nadie admitió al asistente y empezaba otra reunión.");
    if (await p.perdido?.(page)) {
      console.log(`[${reunion.id}] Meet lo sacó antes de entrar. Mostraba: ${cuerpo.replace(/\s+/g, " ").slice(0, 160)}`);
      seguidas = ahora() - pedida < 60_000 ? seguidas + 1 : 1;
      if (seguidas > 3) throw new Error("La plataforma sacó al asistente varias veces antes de entrar.");
      await espera(4000);
      pedida = ahora();
      await pedir();
      await espera(3000);
      continue;
    }
    if (!avisado) {
      avisado = true;
      await estado("sala_espera", "Esperando a que lo admitan. En Meet: Personas > tres puntos junto al asistente > Admitir ingreso.");
    }
    await espera(1500);
  }
}

/**
 * Una presencia en una llamada: entra, espera a que lo admitan, lee subtítulos
 * y sale. No sabe nada de Claude ni del panel; avisa por los manejadores.
 *
 * No escucha audio. Los subtítulos los calcula la propia plataforma, que ya
 * sabe quién habla en cada momento: salen gratis, con nombre y sin cargar este
 * equipo, donde transcribir en local a la vez que corre la reunión no cabe.
 */
export async function asistir(reunion, { estado, segmentos, personas, segundo, cancelado, hayOtra = () => false }) {
  const p = plataformas[reunion.plataforma];
  const ctx = await abrirChrome();
  try {
    const page = ctx.pages()[0] ?? (await ctx.newPage());
    await estado("entrando");
    const pedir = async () => {
      await page.goto(p.url(reunion.enlace), { waitUntil: "domcontentloaded", timeout: 60_000 });
      await p.pedirEntrada(page, config.nombre);
    };
    await pedir();
    const salida = await esperarAdmision({ page, p, reunion, estado, cancelado, hayOtra, pedir });
    if (salida) return salida;

    await estado("en_curso");
    await p.subtitulos(page);

    const cons = new Consolidador(Date.now().toString(36), segundo);
    let soloDesde = null;
    // Si se retoma tras una caída, ya hubo gente.
    let huboGente = Boolean(reunion.iniciada_en);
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

        if (v.personas.length > 1 || v.total > 1) {
          huboGente = true;
          soloDesde = null;
        } else {
          // Meet deja el último subtítulo en pantalla: solo cuenta que aparezca texto nuevo.
          if (cambios.length) soloDesde = null;
          soloDesde ??= Date.now();
          const espera = !huboGente ? config.esperaSalaMin * 60 : v.total === 1 ? config.soloSeg : config.soloMin * 60;
          if (Date.now() - soloDesde > espera * 1000) return { motivo: huboGente ? "Se quedó solo" : "No llegó nadie", dentro: true };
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
