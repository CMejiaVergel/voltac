import { correrAgente } from "./agente.mjs";
import { crearCerebro } from "./cerebro.mjs";
import { panel } from "./panel.mjs";

/**
 * Una reunión de mentira que recorre todo menos el navegador: transcripción en
 * vivo, recomendaciones, chat, acta y pendientes en el calendario.
 *
 *   npm run simular                  con Claude (gasta un poco de tu plan)
 *   npm run simular -- --sin-claude  con respuestas fijas, para probar el panel
 */
const GUION = [
  ["Laura Gómez", "Buenas tardes a todos, gracias por conectarse. Soy Laura, gerente de operaciones de Transportes del Caribe."],
  ["Carlos Mejía", "Hola Laura, mucho gusto. Carlos Mejía, de Voltac Systems. Cuéntanos un poco qué está pasando con los despachos."],
  ["Laura Gómez", "El problema es que todo lo llevamos en Excel. Son ciento veinte despachos diarios y perdemos como tres horas consolidando la información, y a veces se nos duplican las guías."],
  ["Andrés Ruiz", "Yo soy Andrés, el de sistemas. Agregaría que el inventario está en un SQL Server viejo y no tiene API, entonces cualquier cosa nueva tiene que leer de ahí."],
  ["Carlos Mejía", "Entiendo. Nosotros podríamos montar un panel web que lea esa base y un asistente que avise a los conductores por WhatsApp."],
  ["Laura Gómez", "Me gusta, pero me preocupa el tiempo. Necesito algo funcionando antes del quince de febrero porque arranca la temporada alta. Y el presupuesto aprobado es de cuarenta millones."],
  ["Andrés Ruiz", "De seguridad, yo no puedo dar acceso directo a producción. Tendría que ser una réplica de solo lectura."],
  ["Carlos Mejía", "Perfecto, con una réplica nos basta. Yo les envío la propuesta con cronograma el treinta de diciembre."],
  ["Laura Gómez", "Listo. Andrés, ¿tú puedes tener la réplica para el ocho de enero? ¿Y Carlos, eso incluye soporte después de la entrega?"],
  ["Andrés Ruiz", "Sí, el ocho de enero la tengo. Y también les paso el diccionario de datos, apenas lo encuentre."],
];

const falso = {
  analizar: async ({ nuevos, previo }) => ({
    analisis: {
      proposito: "Evaluar un panel de despachos (respuesta fija de prueba).",
      resumen: "Transportes del Caribe quiere dejar Excel para sus 120 despachos diarios.",
      tema_actual: nuevos.at(-1).texto.slice(0, 60),
      participantes: [
        { nombre: "Laura Gómez", rol: "Gerente de operaciones (cliente)", evidencia: "se presentó así" },
        { nombre: "Andrés Ruiz", rol: "Sistemas (cliente)", evidencia: "se presentó así" },
      ],
      acuerdos: previo ? ["Trabajar sobre una réplica de solo lectura"] : [],
      preguntas_abiertas: ["¿El precio incluye soporte?"],
    },
    recomendaciones: [{ tipo: "responder", titulo: "Aclara el soporte", texto: "Di cuántos meses de soporte incluye y qué cuesta después." }],
    uso: { entrada: 0, salida: 0 },
  }),
  responder: async ({ pregunta }) => `Respuesta fija de prueba a: ${pregunta}`,
  redactarActa: async () => ({
    titulo: "Panel de despachos para Transportes del Caribe",
    proposito: "Definir el alcance de un panel de despachos. (Acta fija de prueba)",
    resumen_ejecutivo: "Transportes del Caribe gestiona 120 despachos diarios en Excel y pierde unas tres horas al día. Voltac propuso un panel web con avisos por WhatsApp. El presupuesto es de 40 millones y debe operar antes del 15 de febrero.",
    objetivos: ["Eliminar la consolidación manual", "Evitar guías duplicadas"],
    participantes: [
      { nombre: "Laura Gómez", rol: "Gerente de operaciones", aportes: "Planteó el problema, el plazo y el presupuesto." },
      { nombre: "Andrés Ruiz", rol: "Sistemas", aportes: "Exigió una réplica de solo lectura." },
      { nombre: "Carlos Mejía", rol: "Voltac Systems", aportes: "Propuso la solución y se comprometió con la propuesta." },
    ],
    temas: [{ titulo: "Situación actual", desarrollo: "El inventario vive en un SQL Server sin API." }],
    puntos_clave: ["Presupuesto aprobado: 40 millones"],
    hitos: ["15 de febrero: sistema en operación"],
    decisiones: ["Leer de una réplica, no de producción"],
    pendientes: [
      { descripcion: "Enviar propuesta con cronograma", responsable: "Carlos Mejía", fecha: "2026-12-30" },
      { descripcion: "Entregar la réplica de solo lectura", responsable: "Andrés Ruiz", fecha: "2027-01-08" },
      { descripcion: "Compartir el diccionario de datos", responsable: "Andrés Ruiz", fecha: null },
    ],
    proximos_pasos: ["Revisar la propuesta con Laura"],
    transcripcion_resumida: "Laura explicó que llevan los despachos en Excel. Andrés aclaró que el inventario no tiene API. Carlos propuso un panel web.",
  }),
};

const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const sinClaude = process.argv.includes("--sin-claude");
const uid = `simulacion-${Date.now()}`;
const titulo = `Simulación ${uid.slice(-6)}`;
const ahora = new Date(Date.now() - 5 * 3600_000).toISOString().slice(0, 16);

await panel("calendario", {
  eventos: [{ uid, titulo, enlace: "https://meet.google.com/aaa-bbbb-ccc", inicia_en: ahora, duracion_min: 30, descripcion: "Primera reunión con un posible cliente de logística." }],
});
const { id } = (await panel("listar")).reuniones.find((r) => r.titulo === titulo);
console.log(`Ábrela en el panel: /admin/meetings/${id}`);

let fin = false;
await correrAgente({
  soloId: id,
  cerebro: sinClaude ? falso : crearCerebro(),
  hasta: () => fin,
  asistir: async (_r, { estado, segmentos, personas, cancelado }) => {
    await estado("entrando");
    await dormir(1000);
    await estado("en_curso");
    personas([...new Set(GUION.map((g) => g[0]))]);
    for (const [i, [hablante, texto]] of GUION.entries()) {
      const palabras = texto.split(" ");
      for (let n = 6; n < palabras.length + 6 && !cancelado(); n += 6) {
        segmentos([{ clave: `sim-${i}`, hablante, texto: palabras.slice(0, n).join(" "), segundo: i * 14 }]);
        await dormir(sinClaude ? 250 : 1300);
      }
    }
    if (!sinClaude) await dormir(25_000);
    vigilar();
    return { motivo: "Fin de la simulación", dentro: true };
  },
});

async function vigilar() {
  for (;;) {
    await dormir(1500);
    const { reunion } = await panel("leer", { id });
    if (!["lista", "error"].includes(reunion.estado)) continue;
    console.log(`Terminó: ${reunion.estado}${reunion.detalle_estado ? ` (${reunion.detalle_estado})` : ""}`);
    fin = true;
    return;
  }
}
