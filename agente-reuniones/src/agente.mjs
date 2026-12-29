import { config } from "./config.mjs";
import { panel } from "./panel.mjs";

const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(new Date().toLocaleTimeString("es-CO"), ...a);

/** Repite una llamada al panel que no se puede perder. Un corte de red no puede costar un acta. */
export async function insistir(accion, datos, veces = 20) {
  for (let i = 1; ; i++) {
    try {
      return await panel(accion, datos);
    } catch (e) {
      if (i >= veces || (e.status && e.status < 500)) throw e;
      await dormir(Math.min(30_000, 1000 * i));
    }
  }
}

/** Una reunión en marcha: transcripción por un lado, análisis por el otro. */
class Sesion {
  constructor(reunion, { asistir, cerebro, avisoClaude, medir, cerrando }) {
    Object.assign(this, { reunion, asistir, cerebro, avisoClaude, medir, cerrando });
    this.cancelada = false;
    this.pendientes = new Map();
    this.segmentos = new Map();
    this.previo = null;
    this.recientes = [];
    this.personas = [];
    this.analizados = 0;
    this.forzar = false;
    this.viva = true;
    this.cero = Date.now();
  }

  segundo = () => Math.max(0, Math.floor((Date.now() - this.cero) / 1000));

  async correr() {
    const { id } = this.reunion;
    if (this.reunion.iniciada_en) {
      // Se retoma tras una caída: el reloj y la memoria siguen donde iban.
      this.cero = Date.parse(`${this.reunion.iniciada_en}:00-05:00`);
      const r = await panel("leer", { id });
      this.previo = r.reunion.analisis;
      for (const s of r.segmentos) this.segmentos.set(`previo-${s.id}`, s);
      this.analizados = this.segmentos.size;
    }
    const envio = this.#enviar();
    const analisis = this.#analizar();
    let error = null;
    let r = null;
    try {
      r = await this.asistir(this.reunion, {
        segundo: this.segundo,
        cancelado: () => this.cancelada,
        hayOtra: () => this.hayOtra,
        personas: (p) => (this.personas = p),
        segmentos: (lista) => {
          for (const s of lista) {
            this.segmentos.set(s.clave, s);
            this.pendientes.set(s.clave, s);
          }
        },
        estado: async (estado, detalle) => {
          log(`[${id}] ${estado}${detalle ? `: ${detalle}` : ""}`);
          if (estado === "en_curso" && !this.empezo) {
            this.empezo = true;
            if (!this.reunion.iniciada_en) this.cero = Date.now();
          }
          await insistir("estado", { id, estado, detalle });
        },
      });
    } catch (e) {
      error = e;
    }
    this.viva = false;
    // Al apagar el servicio no se da por terminada: queda como estaba y se retoma al volver.
    if (this.cerrando()) return envio;
    await Promise.all([envio, analisis]);
    log(`[${id}] fuera: ${error?.message ?? r.motivo}`);

    // Con algo transcrito hay acta, aunque la salida haya sido por un error.
    if (this.segmentos.size) await insistir("estado", { id, estado: "procesando" });
    else
      await insistir("estado", {
        id,
        estado: error || r.dentro ? "error" : "cancelada",
        detalle: error?.message ?? (r.dentro ? "Terminó sin que se recibieran subtítulos." : r.motivo),
      });
  }

  async #enviar() {
    while (this.viva || this.pendientes.size) {
      if (this.pendientes.size) {
        const lote = [...this.pendientes.values()].slice(0, 200);
        for (const s of lote) this.pendientes.delete(s.clave);
        try {
          await panel("segmentos", { id: this.reunion.id, segmentos: lote });
          this.fallos = 0;
        } catch (e) {
          // Vuelve a la cola, salvo lo que ya se corrigió mientras tanto.
          for (const s of lote) if (!this.pendientes.has(s.clave)) this.pendientes.set(s.clave, s);
          if (!this.viva && ++this.fallos > 20) return log("No se pudo enviar el final de la transcripción:", e.message);
          await dormir(3000);
        }
      }
      await dormir(1200);
    }
  }

  /**
   * Análisis periódico. A Claude solo le llega lo nuevo más su resumen
   * anterior, así que cada consulta cuesta lo mismo en el minuto 5 que en el 90.
   */
  async #analizar() {
    let ultimo = Date.now() - config.cadaSegundos * 500;
    let castigo = 0;
    let contadas = [...this.segmentos.values()].reduce((n, s) => n + s.texto.split(" ").length, 0);
    while (this.viva) {
      await dormir(1000);
      const lista = [...this.segmentos.values()];
      const nuevos = lista.slice(this.analizados);
      /* Se cuenta sobre el total y no sobre `nuevos`: el último trozo se repite
         en cada vuelta, y un silencio no debe gastar otra consulta. */
      const total = lista.reduce((n, s) => n + s.texto.split(" ").length, 0);
      const cuantas = total - contadas;
      const toca = Date.now() - ultimo > (config.cadaSegundos + castigo) * 1000 && cuantas >= config.minPalabras;
      if (!nuevos.length || !(toca || this.forzar)) continue;
      this.forzar = false;
      ultimo = Date.now();
      try {
        const r = await this.cerebro.analizar({
          reunion: this.reunion,
          previo: this.previo,
          recientes: this.recientes.slice(-8),
          nuevos,
          personas: this.personas,
        });
        this.previo = r.analisis;
        this.recientes.push(...r.recomendaciones.map((x) => x.titulo));
        // El último trozo puede seguir creciendo: vuelve a entrar la próxima vez.
        this.analizados = Math.max(this.analizados, lista.length - 1);
        contadas = total;
        castigo = 0;
        this.avisoClaude("ok");
        log(`[${this.reunion.id}] análisis: ${r.uso.entrada} tokens de entrada, ${r.uso.salida} de salida`);
        await insistir("analisis", {
          id: this.reunion.id,
          analisis: r.analisis,
          recomendaciones: r.recomendaciones,
          segundo: this.segundo(),
        }, 4);
        void this.medir(this.reunion.id, 5 * 60_000);
      } catch (e) {
        castigo = Math.min(600, castigo * 2 + 60);
        this.avisoClaude(e.message);
        log(`[${this.reunion.id}] análisis fallido:`, e.message);
      }
    }
  }
}

/**
 * Bucle principal. `soloId` limita todo a una reunión (lo usa la simulación).
 * Termina solo si `hasta` lo pide.
 */
export async function correrAgente({ asistir, cerebro, leerCalendarios = null, leerCuota = null, cerrando = () => false, soloId = null, hasta = () => false, pausaActa = 10 * 60_000 }) {
  const sesiones = new Map();
  const actas = new Set();
  const contestando = new Set();
  let claude = "sin usar todavía";
  let calendario = leerCalendarios ? "leyendo" : "sin conectar";
  let proximoCalendario = 0;
  let leyendo = false;
  let caido = false;
  const avisoClaude = (m) => (claude = m);
  const mia = (id) => soloId === null || id === soloId;

  /** Anota en el panel cuánto va usado del plan. `cada` evita medir más seguido que eso. */
  let medida = 0;
  const medir = async (id = null, cada = 0) => {
    if (!leerCuota || Date.now() - medida < cada) return;
    medida = Date.now();
    try {
      const c = await leerCuota();
      if (c) await panel("cuota", { id, ...c });
    } catch (e) {
      log("No se pudo leer la cuota de Claude:", e.message);
    }
  };

  /**
   * El acta no se pierde porque Claude no esté: la transcripción ya está en el
   * panel. Sin cupo o sin sesión se espera y se reintenta lo que haga falta; un
   * fallo de otro tipo se intenta tres veces y se deja en manos de la persona.
   */
  const hacerActa = async (id) => {
    try {
      for (let fallos = 0; ; ) {
        const { reunion, segmentos } = await insistir("leer", { id }, 5);
        if (reunion.estado !== "procesando") return;
        try {
          log(`[${id}] redactando el acta`);
          const acta = await cerebro.redactarActa({ reunion, segmentos });
          await insistir("acta", { id, acta });
          avisoClaude("ok");
          log(`[${id}] acta lista`);
          await medir(id);
          return;
        } catch (e) {
          avisoClaude(e.message);
          log(`[${id}] acta fallida:`, e.message);
          if (!e.espera && ++fallos >= 3) {
            await insistir("estado", { id, estado: "error", detalle: `No se pudo hacer el acta: ${e.message}` });
            return;
          }
          const detalle = `${e.message} La transcripción está guardada y el acta se hará sola en cuanto se pueda.`;
          await insistir("estado", { id, estado: "procesando", detalle });
          await dormir(e.espera ? pausaActa : pausaActa / 10);
        }
      }
    } catch (e) {
      log(`[${id}] acta abandonada:`, e.message);
    } finally {
      actas.delete(id);
    }
  };

  const contestar = async (m) => {
    try {
      const { reunion, segmentos } = await panel("leer", { id: m.reunion_id });
      const respuesta = await cerebro.responder({ reunion, segmentos, pregunta: m.pregunta });
      avisoClaude("ok");
      await insistir("respuesta", { id: m.id, respuesta });
      void medir(m.reunion_id, 5 * 60_000);
    } catch (e) {
      avisoClaude(e.message);
      await insistir("respuesta", { id: m.id, respuesta: e.message, error: true }).catch(() => {});
    } finally {
      contestando.delete(m.id);
    }
  };

  void medir();
  while (!hasta()) {
    if (leerCalendarios && !leyendo && Date.now() > proximoCalendario) {
      leyendo = true;
      proximoCalendario = Date.now() + config.calendarioSeg * 1000;
      leerCalendarios()
        .then(async (c) => {
          await panel("calendario", c);
          calendario = `${c.eventos.length} reuniones próximas`;
        })
        .catch((e) => {
          calendario = e.message;
          // Si Google se queja, no se le insiste cada pocos segundos.
          proximoCalendario = Date.now() + 5 * 60_000;
        })
        .finally(() => (leyendo = false));
    }

    try {
      const p = await panel("pulso", { activas: [...sesiones.keys(), ...actas], claude, calendario });
      if (caido) log("Conectado de nuevo con el panel.");
      caido = false;

      for (const o of p.ordenes) {
        const s = sesiones.get(o.id);
        if (s && o.orden === "salir") s.cancelada = true;
        if (s && o.orden === "analizar") s.forzar = true;
      }
      for (const r of p.actas.filter((x) => mia(x.id))) {
        actas.add(r.id);
        void hacerActa(r.id);
      }
      for (const m of p.preguntas.filter((x) => mia(x.reunion_id) && !contestando.has(x.id))) {
        contestando.add(m.id);
        void contestar(m);
      }
      // Una llamada a la vez: el perfil de Chrome no se puede abrir dos veces.
      const siguiente = !cerrando() && p.entrar.find((x) => mia(x.id));
      for (const s of sesiones.values()) s.hayOtra = Boolean(siguiente);
      if (siguiente && !sesiones.size) {
        log(`[${siguiente.id}] entrando a «${siguiente.titulo}»`);
        const s = new Sesion(siguiente, { asistir, cerebro, avisoClaude, medir, cerrando });
        sesiones.set(siguiente.id, s);
        void medir(siguiente.id);
        s.correr()
          .catch((e) => log(`[${siguiente.id}] fallo:`, e.message))
          .finally(() => sesiones.delete(siguiente.id));
      }
    } catch (e) {
      if (e.status === 401) throw new Error("El panel no reconoce la clave. Crea otra en Meetings > Conectar asistente.");
      if (!caido) log("Sin conexión con el panel:", e.message);
      caido = true;
    }
    await dormir(2000);
  }
}
