import { baseGestion } from "../base";

/** Las tablas de las instalaciones fotovoltaicas, colgadas del proyecto al que pertenecen. */
let lista: Promise<void> | null = null;

export async function baseSolar() {
  const db = await baseGestion();
  lista ??= db
    .exec(`
      CREATE TABLE IF NOT EXISTS fv_fichas (
        gestion_id INTEGER PRIMARY KEY REFERENCES gestion(id) ON DELETE CASCADE,
        lead_id INTEGER,
        estudio_id INTEGER,
        direccion TEXT NOT NULL DEFAULT '',
        municipio TEXT NOT NULL DEFAULT '',
        operador TEXT NOT NULL DEFAULT '',
        cuenta TEXT NOT NULL DEFAULT '',
        acometida TEXT NOT NULL DEFAULT '',
        techo TEXT NOT NULL DEFAULT '',
        consumo_kwh REAL NOT NULL DEFAULT 0,
        potencia_kwp REAL NOT NULL DEFAULT 0,
        paneles INTEGER NOT NULL DEFAULT 0,
        panel_wp REAL NOT NULL DEFAULT 0,
        generacion_kwh REAL NOT NULL DEFAULT 0,
        area_m2 REAL NOT NULL DEFAULT 0,
        bateria_kwh REAL NOT NULL DEFAULT 0,
        inversor TEXT NOT NULL DEFAULT '',
        estructura TEXT NOT NULL DEFAULT '',
        monitoreo TEXT NOT NULL DEFAULT '',
        garantia_meses INTEGER NOT NULL DEFAULT 0,
        mano_obra REAL NOT NULL DEFAULT 0,
        ingenieria REAL NOT NULL DEFAULT 0,
        transporte REAL NOT NULL DEFAULT 0,
        imprevistos_pct REAL NOT NULL DEFAULT 0,
        utilidad_pct REAL NOT NULL DEFAULT 0,
        estimado REAL NOT NULL DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS fv_materiales (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        gestion_id INTEGER NOT NULL REFERENCES gestion(id) ON DELETE CASCADE,
        grupo TEXT NOT NULL,
        nombre TEXT NOT NULL,
        referencia TEXT NOT NULL DEFAULT '',
        cantidad REAL NOT NULL DEFAULT 1,
        unidad TEXT NOT NULL DEFAULT 'und',
        costo REAL NOT NULL DEFAULT 0,
        tax_id TEXT NOT NULL DEFAULT '1',
        /* Un proveedor de Contabilidad. */
        proveedor_id INTEGER,
        estado TEXT NOT NULL DEFAULT 'por_comprar',
        llega TEXT,
        nota TEXT NOT NULL DEFAULT ''
      );
      CREATE INDEX IF NOT EXISTS idx_fvmat_gestion ON fv_materiales(gestion_id);
      CREATE TABLE IF NOT EXISTS fv_tramites (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        gestion_id INTEGER NOT NULL REFERENCES gestion(id) ON DELETE CASCADE,
        clave TEXT NOT NULL DEFAULT '',
        nombre TEXT NOT NULL,
        ante TEXT NOT NULL DEFAULT '',
        estado TEXT NOT NULL DEFAULT 'pendiente',
        radicado TEXT NOT NULL DEFAULT '',
        radicado_en TEXT,
        limite TEXT,
        enlace TEXT NOT NULL DEFAULT '',
        nota TEXT NOT NULL DEFAULT ''
      );
      CREATE INDEX IF NOT EXISTS idx_fvtra_gestion ON fv_tramites(gestion_id);
      /* Qué cotizaciones de Contabilidad salieron de cada proyecto. */
      CREATE TABLE IF NOT EXISTS fv_cotizaciones (
        cotizacion_id INTEGER PRIMARY KEY,
        gestion_id INTEGER NOT NULL REFERENCES gestion(id) ON DELETE CASCADE
      );
    `)
    .catch((e) => {
      lista = null;
      throw e;
    });
  await lista;
  return db;
}
