import { getDB } from "@voltac/core/db";

/**
 * Clientes, proyectos y tickets: lo que se trabaja por dentro.
 *
 * Va en la base de la marca, junto a los leads. La vitrina de la página sigue en `projects`:
 * esto es otra cosa, lo que se está haciendo ahora y para quién.
 */
let lista: Promise<void> | null = null;

export async function baseGestion() {
  const db = await getDB();
  lista ??= db
    .exec(`
      CREATE TABLE IF NOT EXISTS empresas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL COLLATE NOCASE,
        nit TEXT NOT NULL DEFAULT '',
        sector TEXT NOT NULL DEFAULT '',
        ciudad TEXT NOT NULL DEFAULT '',
        web TEXT NOT NULL DEFAULT '',
        /* Con qué dominios escriben: así un correo suyo cae solo en su carpeta. */
        dominios TEXT NOT NULL DEFAULT '[]',
        tono TEXT NOT NULL DEFAULT 'azul',
        notas TEXT NOT NULL DEFAULT '',
        siguiente TEXT NOT NULL DEFAULT '',
        siguiente_en TEXT,
        archivada INTEGER NOT NULL DEFAULT 0,
        /* Su ficha en Contabilidad, que es la que sale en cotizaciones y facturas. */
        contable_id INTEGER,
        creado_en TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE UNIQUE INDEX IF NOT EXISTS idx_empresas_contable ON empresas(contable_id) WHERE contable_id IS NOT NULL;
      CREATE TABLE IF NOT EXISTS empresa_personas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        empresa_id INTEGER NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
        nombre TEXT NOT NULL,
        cargo TEXT NOT NULL DEFAULT '',
        correo TEXT NOT NULL DEFAULT '' COLLATE NOCASE,
        telefono TEXT NOT NULL DEFAULT ''
      );
      CREATE INDEX IF NOT EXISTS idx_personas_empresa ON empresa_personas(empresa_id);
      CREATE TABLE IF NOT EXISTS empresa_leads (
        lead_id INTEGER PRIMARY KEY,
        empresa_id INTEGER NOT NULL REFERENCES empresas(id) ON DELETE CASCADE
      );
      CREATE TABLE IF NOT EXISTS gestion (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL,
        tipo TEXT NOT NULL,
        empresa_id INTEGER REFERENCES empresas(id) ON DELETE SET NULL,
        producto TEXT NOT NULL DEFAULT '',
        estado TEXT NOT NULL DEFAULT 'planeado',
        inicia TEXT,
        termina TEXT,
        objetivo TEXT NOT NULL DEFAULT '',
        responsable TEXT NOT NULL DEFAULT '',
        creado_por TEXT NOT NULL DEFAULT '',
        creado_en TEXT NOT NULL DEFAULT (datetime('now')),
        actualizado_en TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE TABLE IF NOT EXISTS gestion_tareas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        gestion_id INTEGER NOT NULL REFERENCES gestion(id) ON DELETE CASCADE,
        etapa_id INTEGER,
        clase TEXT NOT NULL DEFAULT 'tarea',
        titulo TEXT NOT NULL,
        detalle TEXT NOT NULL DEFAULT '',
        estado TEXT NOT NULL DEFAULT 'por_hacer',
        prioridad TEXT NOT NULL DEFAULT 'Media',
        responsable TEXT NOT NULL DEFAULT '',
        inicia TEXT,
        termina TEXT,
        orden INTEGER NOT NULL DEFAULT 0,
        creada_en TEXT NOT NULL DEFAULT (datetime('now')),
        hecha_en TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_gtareas_gestion ON gestion_tareas(gestion_id, orden);
      CREATE INDEX IF NOT EXISTS idx_gtareas_termina ON gestion_tareas(termina);
      CREATE TABLE IF NOT EXISTS gestion_usuarios (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        gestion_id INTEGER NOT NULL REFERENCES gestion(id) ON DELETE CASCADE,
        nombre TEXT NOT NULL,
        correo TEXT NOT NULL DEFAULT '',
        cargo TEXT NOT NULL DEFAULT '',
        activo INTEGER NOT NULL DEFAULT 1
      );
      CREATE TABLE IF NOT EXISTS gestion_notas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        gestion_id INTEGER NOT NULL REFERENCES gestion(id) ON DELETE CASCADE,
        texto TEXT NOT NULL,
        autor TEXT NOT NULL DEFAULT '',
        automatica INTEGER NOT NULL DEFAULT 0,
        creado_en TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE TABLE IF NOT EXISTS tickets (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        titulo TEXT NOT NULL,
        detalle TEXT NOT NULL DEFAULT '',
        gestion_id INTEGER REFERENCES gestion(id) ON DELETE SET NULL,
        empresa_id INTEGER REFERENCES empresas(id) ON DELETE SET NULL,
        clase TEXT NOT NULL DEFAULT 'falla',
        prioridad TEXT NOT NULL DEFAULT 'Media',
        estado TEXT NOT NULL DEFAULT 'nuevo',
        reporta TEXT NOT NULL DEFAULT '',
        correo TEXT NOT NULL DEFAULT '',
        /* El correo del que salió, «buzón:mensaje». */
        correo_ref TEXT,
        limite TEXT,
        creado_por TEXT NOT NULL DEFAULT '',
        creado_en TEXT NOT NULL DEFAULT (datetime('now')),
        atendido_en TEXT,
        resuelto_en TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_tickets_estado ON tickets(estado, limite);
      CREATE TABLE IF NOT EXISTS ticket_notas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ticket_id INTEGER NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
        texto TEXT NOT NULL,
        autor TEXT NOT NULL DEFAULT '',
        automatica INTEGER NOT NULL DEFAULT 0,
        creado_en TEXT NOT NULL DEFAULT (datetime('now'))
      );
      /* Qué avisos ya vio cada persona. */
      CREATE TABLE IF NOT EXISTS panel_vistos (
        usuario TEXT NOT NULL,
        clave TEXT NOT NULL,
        en TEXT NOT NULL DEFAULT (datetime('now')),
        PRIMARY KEY (usuario, clave)
      );
    `)
    .catch((e) => {
      lista = null;
      throw e;
    });
  await lista;
  return db;
}
