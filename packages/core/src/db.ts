import sqlite3 from 'sqlite3';
import { open, Database } from 'sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { accountingPath, contentPath, meetingsPath, operationalPath, systemPath } from './paths';
import { currentVertical } from './vertical';
import { PUC } from './accounting/puc';

/**
 * Acceso a datos compartido por las dos lineas de negocio.
 *
 * La forma de la base responde a como esta constituida la empresa:
 *
 *   DATA_DIR/
 *     contabilidad.db      <- una sola: la empresa es una sola
 *     sistema.db           <- usuarios del panel y auditoria, tambien comunes
 *     contenido.db         <- calendario editorial y publicaciones, comunes
 *     systems/voltac.db    <- prospectos, proyectos y noticias de esa marca
 *     energy/voltac.db     <- idem, de la otra marca
 *
 * Cada aplicacion abre UNICAMENTE la base de su vertical y adjunta la
 * contabilidad. Esa separacion no es una convencion que haya que recordar al
 * escribir cada consulta: es fisica. Un `SELECT ... FROM quotes` en el panel de
 * Systems no puede devolver un prospecto de Energy porque esas filas no estan
 * en el archivo que tiene abierto. Con una sola base y una columna `vertical`
 * habria bastado olvidar un `WHERE` en cualquiera de los noventa sitios de
 * consulta para mezclar las marcas.
 *
 * En cambio `FROM acc_invoices` resuelve solo a la base adjunta, sin prefijo,
 * asi que la contabilidad se ve completa desde ambos paneles —que es justo lo
 * que necesitan los contadores.
 */

let db: Database | null = null;
let abriendo: Promise<Database> | null = null;

/** Lo que dice el RUT de un cliente o de un proveedor y cambia sus facturas. */
const FISCAL = { dv: "TEXT", persona: "TEXT", responsabilidades: "TEXT", ciudad: "TEXT", municipio: "TEXT", ciiu: "TEXT", contacto: "TEXT" };

/**
 * La conexion, ya con el esquema al dia.
 *
 * Se guarda la PROMESA y no solo el resultado: con dos consultas a la vez en un
 * proceso recien arrancado, las dos veian `db` vacio, las dos abrian la base y
 * la segunda fallaba con "database sys is already in use".
 */
export function getDB(): Promise<Database> {
  abriendo ??= abrir().catch((err) => {
    // Sin esto, un fallo pasajero al arrancar dejaria la app caida hasta reiniciarla.
    abriendo = null;
    db = null;
    throw err;
  });
  return abriendo;
}

async function abrir(): Promise<Database> {
  if (!db) {
    const propia = operationalPath(currentVertical());
    mkdirSync(dirname(propia), { recursive: true });

    db = await open({ filename: propia, driver: sqlite3.Database });

    // La contabilidad es de la empresa, no de la linea de negocio.
    mkdirSync(dirname(accountingPath()), { recursive: true });
    await db.exec(`ATTACH DATABASE '${accountingPath().replace(/'/g, "''")}' AS conta`);

    // Identidad: quien entra al panel y que hizo. Tambien de la empresa, pero
    // en archivo propio para que restaurar la contabilidad no vuelva atras las
    // cuentas de usuario ni el registro de auditoria.
    await db.exec(`ATTACH DATABASE '${systemPath().replace(/'/g, "''")}' AS sys`);

    // Contenido: el calendario editorial es de quien lleva las dos marcas a la
    // vez, asi que no puede vivir en una base por marca.
    await db.exec(`ATTACH DATABASE '${contentPath().replace(/'/g, "''")}' AS cont`);

    // Reuniones: transcripciones y actas. Ver `meetingsPath`.
    await db.exec(`ATTACH DATABASE '${meetingsPath().replace(/'/g, "''")}' AS reu`);

    // Integridad referencial y espera ante escrituras concurrentes: dos
    // aplicaciones escriben ahora sobre el mismo archivo de contabilidad.
    await db.exec('PRAGMA foreign_keys = ON');
    await db.exec('PRAGMA busy_timeout = 5000');
    await db.exec('PRAGMA journal_mode = WAL');

    /*
     * Usuarios del panel.
     *
     * Antes no habia tabla: el acceso era un usuario y una contrasena en
     * variables de entorno, una sola identidad para toda la empresa. Con
     * contadores y moderadores entrando al mismo panel eso deja de servir, no
     * por los permisos sino porque no se puede saber quien hizo que.
     *
     * `usuario` es NOCASE a proposito: nadie deberia quedarse fuera por haber
     * escrito su nombre con mayuscula inicial.
     */
    await db.exec(`
      CREATE TABLE IF NOT EXISTS sys.usuarios (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        usuario TEXT NOT NULL COLLATE NOCASE UNIQUE,
        nombre TEXT NOT NULL DEFAULT '',
        password_hash TEXT NOT NULL,
        rol TEXT NOT NULL,
        activo INTEGER NOT NULL DEFAULT 1,
        creado_en TEXT NOT NULL DEFAULT (datetime('now')),
        ultimo_acceso TEXT
      );

      CREATE TABLE IF NOT EXISTS sys.auditoria (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        at TEXT NOT NULL DEFAULT (datetime('now')),
        usuario TEXT,
        rol TEXT,
        vertical TEXT,
        accion TEXT NOT NULL,
        detalle TEXT,
        ip TEXT
      );

      CREATE INDEX IF NOT EXISTS sys.idx_auditoria_at ON auditoria(at);
      CREATE INDEX IF NOT EXISTS sys.idx_auditoria_usuario ON auditoria(usuario, at);
    `);

    /*
     * Calendario editorial.
     *
     * `marca` admite 'ambas' porque hay actividades que no son de una linea ni
     * de otra: una sesion de grabacion en la que se sacan piezas para las dos,
     * una reunion de planificacion.
     *
     * Sobre las fechas: se guardan como hora local de Colombia, no en UTC.
     * Colombia no cambia la hora en todo el año, asi que su hora local es
     * inequivoca, y guardar el reloj de pared evita de raiz toda la familia de
     * errores de cinco horas al pintar y al filtrar. Si algun dia hay que
     * operar en otro huso, esto hay que revisarlo a proposito.
     */
    await db.exec(`
      CREATE TABLE IF NOT EXISTS cont.actividades (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        marca TEXT NOT NULL DEFAULT 'ambas',
        titulo TEXT NOT NULL,
        tipo TEXT NOT NULL DEFAULT 'publicacion',
        inicia_en TEXT NOT NULL,
        duracion_min INTEGER NOT NULL DEFAULT 60,
        todo_el_dia INTEGER NOT NULL DEFAULT 0,
        estado TEXT NOT NULL DEFAULT 'planificada',
        responsable TEXT,
        notas TEXT,
        creado_por TEXT,
        creado_en TEXT NOT NULL DEFAULT (datetime('now')),
        actualizado_en TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE INDEX IF NOT EXISTS cont.idx_actividades_inicia ON actividades(inicia_en);
      CREATE INDEX IF NOT EXISTS cont.idx_actividades_marca ON actividades(marca, inicia_en);
    `);

    /*
     * Reuniones (modulo Meetings). Fechas en hora local de Colombia, igual que
     * el calendario. `uid` identifica el evento del calendario del que salio
     * la reunion; es nulo en las que se crean desde el panel.
     */
    await db.exec(`
      CREATE TABLE IF NOT EXISTS reu.reuniones (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        uid TEXT UNIQUE,
        titulo TEXT NOT NULL,
        plataforma TEXT NOT NULL,
        enlace TEXT NOT NULL,
        inicia_en TEXT NOT NULL,
        duracion_min INTEGER NOT NULL DEFAULT 60,
        asistir INTEGER NOT NULL DEFAULT 1,
        estado TEXT NOT NULL DEFAULT 'programada',
        detalle_estado TEXT,
        orden TEXT,
        contexto_previo TEXT,
        origen TEXT NOT NULL DEFAULT 'panel',
        iniciada_en TEXT,
        terminada_en TEXT,
        analisis TEXT,
        acta TEXT,
        creado_en TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX IF NOT EXISTS reu.idx_reuniones_inicia ON reuniones(inicia_en);
      CREATE INDEX IF NOT EXISTS reu.idx_reuniones_estado ON reuniones(estado);

      CREATE TABLE IF NOT EXISTS reu.segmentos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        reunion_id INTEGER NOT NULL,
        clave TEXT NOT NULL,
        rev INTEGER NOT NULL,
        hablante TEXT NOT NULL,
        texto TEXT NOT NULL,
        segundo INTEGER NOT NULL DEFAULT 0,
        UNIQUE (reunion_id, clave)
      );
      CREATE INDEX IF NOT EXISTS reu.idx_segmentos_rev ON segmentos(reunion_id, rev);

      CREATE TABLE IF NOT EXISTS reu.recomendaciones (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        reunion_id INTEGER NOT NULL,
        tipo TEXT NOT NULL,
        titulo TEXT NOT NULL,
        texto TEXT NOT NULL,
        segundo INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS reu.idx_recomendaciones ON recomendaciones(reunion_id, id);

      CREATE TABLE IF NOT EXISTS reu.mensajes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        reunion_id INTEGER NOT NULL,
        pregunta TEXT NOT NULL,
        respuesta TEXT,
        error INTEGER NOT NULL DEFAULT 0,
        creado_en TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX IF NOT EXISTS reu.idx_mensajes ON mensajes(reunion_id, id);

      CREATE TABLE IF NOT EXISTS reu.compromisos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        reunion_id INTEGER NOT NULL,
        descripcion TEXT NOT NULL,
        responsable TEXT,
        fecha TEXT,
        hecho INTEGER NOT NULL DEFAULT 0,
        actividad_id INTEGER
      );
      CREATE INDEX IF NOT EXISTS reu.idx_compromisos ON compromisos(reunion_id);

      CREATE TABLE IF NOT EXISTS reu.agente (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        clave_hash TEXT NOT NULL,
        visto_en TEXT,
        claude TEXT,
        calendario TEXT
      );

      /* Lo que costó cada consulta a Claude, y lecturas de cuánto va usado del plan. */
      CREATE TABLE IF NOT EXISTS reu.consumo (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        reunion_id INTEGER NOT NULL,
        tipo TEXT NOT NULL,
        modelo TEXT NOT NULL,
        entrada INTEGER NOT NULL,
        salida INTEGER NOT NULL,
        creado_en TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX IF NOT EXISTS reu.idx_consumo ON consumo(reunion_id);

      CREATE TABLE IF NOT EXISTS reu.cuota (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        reunion_id INTEGER,
        sesion INTEGER,
        sesion_reinicia TEXT,
        semana INTEGER,
        semana_reinicia TEXT,
        leida_en TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS reu.idx_cuota ON cuota(reunion_id);
    `);

    await db.exec(`
      /*
       * AVISO: esta definicion NO es la que tiene la tabla de Energy en
       * produccion. IF NOT EXISTS no modifica una tabla que ya existe, y la de
       * Energy nacio antes con otras columnas: modality, consumption, address,
       * installType, location, objective, gridType, filePath. Ahi la columna
       * email ademas admite nulos, y aqui es NOT NULL.
       *
       * O sea que hoy conviven dos formas de quotes, una por marca, bajo el
       * mismo nombre. Mientras cada app solo toque la suya no molesta, pero es
       * una trampa para cualquier consulta compartida, y la ingesta multicanal
       * de prospectos se va a apoyar justo en esta tabla. Unificarlas exige
       * migrar datos reales, asi que es una decision a tomar antes de empezar
       * esa parte, no un cambio que se cuele en otro commit.
       */
      CREATE TABLE IF NOT EXISTS quotes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        fullName TEXT NOT NULL,
        email TEXT NOT NULL,
        phone TEXT,
        company TEXT,
        budget TEXT,
        requirement TEXT,
        message TEXT,
        stage TEXT DEFAULT 'Nuevo Prospecto',
        status TEXT DEFAULT 'Pendiente de contacto',
        priority TEXT DEFAULT 'Media',
        assignedTo TEXT,
        followUpDate DATETIME,
        projectType TEXT,
        source TEXT DEFAULT 'Web',
        tags TEXT DEFAULT '[]',
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        isDeleted BOOLEAN DEFAULT 0
      );

      /*
       * Tareas del panel: lo que un sistema automatico no pudo terminar solo.
       *
       * Nace de un caso concreto y del hueco que dejaba. El asistente lee la
       * factura que el prospecto sube en la web; cuando esa foto no se puede
       * leer, antes solo quedaba un aviso en pantalla que alguien tenia que
       * ver por casualidad. Ahora queda una tarea con nombre y con dueño.
       *
       * Vive en la base de la marca y no en una comun: una tarea de Energy no
       * le sirve a nadie en Systems, y separarlas fisicamente evita el
       * "WHERE vertical" olvidado que mezclaria las dos.
       *
       * "datos" es JSON a proposito. Cada tipo de tarea pide cosas distintas
       * --de un recibo hacen falta el consumo pico y la direccion; de un
       * escalamiento, nada-- y una columna por campo obligaria a migrar la
       * tabla cada vez que aparezca un tipo nuevo. Lo que se guarda ahi lo
       * define y lo valida quien resuelve la tarea, no la base.
       */
      CREATE TABLE IF NOT EXISTS tareas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tipo TEXT NOT NULL,
        estado TEXT NOT NULL DEFAULT 'pendiente',
        titulo TEXT NOT NULL,
        detalle TEXT NOT NULL DEFAULT '',
        quoteId INTEGER,
        conversationId TEXT,
        datos TEXT NOT NULL DEFAULT '{}',
        venceEn DATETIME,
        creadaEn DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        resueltaEn DATETIME,
        resueltaPor TEXT,
        nota TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_tareas_estado ON tareas (estado, creadaEn DESC);
      CREATE INDEX IF NOT EXISTS idx_tareas_quote ON tareas (quoteId);

      CREATE TABLE IF NOT EXISTS notes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        quoteId INTEGER,
        content TEXT NOT NULL,
        author TEXT NOT NULL,
        isSystem BOOLEAN DEFAULT 0,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(quoteId) REFERENCES quotes(id)
      );

      CREATE TABLE IF NOT EXISTS api_keys (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        key TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS projects (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        techType TEXT NOT NULL,
        challenge TEXT NOT NULL,
        solution TEXT NOT NULL,
        metrics TEXT DEFAULT '[]',
        isPublished BOOLEAN DEFAULT 0,
        imageUrl TEXT,
        gallery TEXT DEFAULT '[]',
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS news_entries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        titulo TEXT NOT NULL,
        slug TEXT UNIQUE NOT NULL,
        cuerpo TEXT NOT NULL,
        imagen_portada TEXT,
        keywords TEXT DEFAULT '[]',
        fuentes TEXT DEFAULT '',
        estado INTEGER DEFAULT 0,
        fecha_creacion DATETIME DEFAULT CURRENT_TIMESTAMP,
        fecha_actualizacion DATETIME DEFAULT CURRENT_TIMESTAMP,
        fecha_publicacion DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS analytics_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        at DATETIME DEFAULT CURRENT_TIMESTAMP,
        event TEXT NOT NULL,
        path TEXT,
        ipHash TEXT,
        userAgent TEXT,
        referrer TEXT,
        duration INTEGER DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS idx_analytics_at ON analytics_events(at);
      CREATE INDEX IF NOT EXISTS idx_analytics_event ON analytics_events(event);

      /*
       * Estudios de dimensionamiento fotovoltaico.
       *
       * En la practica solo los usa Energy: la tabla se crea en las dos bases
       * porque el esquema es comun, pero en Systems se queda vacia. Vale mas
       * una tabla vacia que una rama condicional en la creacion del esquema.
       *
       * La columna "resultado" guarda el calculo YA HECHO, no solo la entrada.
       * Es deliberado y es lo unico importante de esta tabla: los precios de
       * referencia cambian, y un estudio que se le enseno a un cliente el mes
       * pasado tiene que seguir mostrando la cifra que se le dijo. Recalcular
       * al abrirlo haria que la cotizacion cambiara sola despues de enviada.
       */
      CREATE TABLE IF NOT EXISTS estudios_dimensionamiento (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        lead_id INTEGER REFERENCES quotes(id) ON DELETE SET NULL,
        titulo TEXT NOT NULL DEFAULT '',
        entrada TEXT NOT NULL,
        resultado TEXT NOT NULL,
        calificacion TEXT,
        origen TEXT NOT NULL DEFAULT 'panel',
        notas TEXT,
        creado_por TEXT,
        creado_en TEXT NOT NULL DEFAULT (datetime('now')),
        actualizado_en TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX IF NOT EXISTS idx_estudios_creado ON estudios_dimensionamiento(creado_en);
      CREATE INDEX IF NOT EXISTS idx_estudios_lead ON estudios_dimensionamiento(lead_id);


      -- TABLAS MÓDULO ACCOUNTING
      CREATE TABLE IF NOT EXISTS conta.acc_accounts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        code TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        type TEXT NOT NULL,
        parent_id INTEGER,
        is_active BOOLEAN DEFAULT 1,
        FOREIGN KEY(parent_id) REFERENCES acc_accounts(id)
      );

      CREATE TABLE IF NOT EXISTS conta.acc_clients (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        document_type TEXT,
        document_number TEXT,
        email TEXT,
        phone TEXT,
        address TEXT,
        tax_regime TEXT,
        notes TEXT,
        is_active BOOLEAN DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS conta.acc_suppliers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        document_type TEXT,
        document_number TEXT,
        email TEXT,
        phone TEXT,
        address TEXT,
        category TEXT,
        bank_account TEXT,
        notes TEXT,
        is_active BOOLEAN DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS conta.acc_transactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT NOT NULL,
        date DATETIME NOT NULL,
        amount REAL NOT NULL,
        currency TEXT DEFAULT 'COP',
        category_id INTEGER,
        account_id INTEGER,
        description TEXT NOT NULL,
        payment_method TEXT,
        status TEXT DEFAULT 'Completado',
        attachment_url TEXT,
        reference_id TEXT,
        reference_type TEXT,
        notes TEXT,
        created_by TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(account_id) REFERENCES acc_accounts(id)
      );

      CREATE TABLE IF NOT EXISTS conta.acc_invoices (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        number TEXT NOT NULL,
        type TEXT NOT NULL,
        third_party_id INTEGER NOT NULL,
        issue_date DATETIME NOT NULL,
        due_date DATETIME NOT NULL,
        currency TEXT DEFAULT 'COP',
        subtotal REAL NOT NULL,
        discount REAL DEFAULT 0,
        tax_total REAL DEFAULT 0,
        total REAL NOT NULL,
        status TEXT DEFAULT 'Borrador',
        notes TEXT,
        terms TEXT,
        created_by TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS conta.acc_invoice_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        invoice_id INTEGER NOT NULL,
        description TEXT NOT NULL,
        quantity REAL NOT NULL,
        unit_price REAL NOT NULL,
        discount_pct REAL DEFAULT 0,
        tax_id INTEGER,
        total REAL NOT NULL,
        FOREIGN KEY(invoice_id) REFERENCES acc_invoices(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS conta.acc_quotes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        number TEXT NOT NULL,
        client_id INTEGER NOT NULL,
        issue_date DATETIME NOT NULL,
        expiry_date DATETIME NOT NULL,
        currency TEXT DEFAULT 'COP',
        subtotal REAL NOT NULL,
        discount REAL DEFAULT 0,
        tax_total REAL DEFAULT 0,
        total REAL NOT NULL,
        status TEXT DEFAULT 'Borrador',
        version INTEGER DEFAULT 1,
        converted_invoice_id INTEGER,
        FOREIGN KEY(client_id) REFERENCES acc_clients(id)
      );

      CREATE TABLE IF NOT EXISTS conta.acc_calendar_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        type TEXT NOT NULL,
        date DATETIME NOT NULL,
        time TEXT,
        description TEXT,
        recurrence TEXT DEFAULT 'none',
        linked_id TEXT,
        linked_type TEXT,
        alert_days TEXT DEFAULT '[]',
        created_by TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS conta.acc_webhook_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        event TEXT NOT NULL,
        payload TEXT NOT NULL,
        sent_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        status TEXT NOT NULL,
        response_code INTEGER,
        error_message TEXT
      );

      CREATE TABLE IF NOT EXISTS conta.acc_payments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        invoice_id INTEGER NOT NULL,
        date DATETIME NOT NULL,
        amount REAL NOT NULL,
        method TEXT NOT NULL,
        reference TEXT,
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(invoice_id) REFERENCES acc_invoices(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS conta.acc_quote_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        quote_id INTEGER NOT NULL,
        description TEXT NOT NULL,
        quantity REAL NOT NULL,
        unit_price REAL NOT NULL,
        discount_pct REAL DEFAULT 0,
        tax_id INTEGER,
        total REAL NOT NULL,
        FOREIGN KEY(quote_id) REFERENCES acc_quotes(id) ON DELETE CASCADE
      );
    `);

    /*
     * Datos del asesor. Se anaden con ALTER y no en el CREATE porque la tabla
     * ya existe en produccion y IF NOT EXISTS no la modifica.
     *
     * `cargo` y `telefono` existen para que el asistente pueda presentarse con
     * el nombre y el puesto de quien atiende, en vez de con uno fijo. Hasta
     * ahora se presentaba siempre como la misma persona, lo cual deja de servir
     * en cuanto atiende alguien mas.
     */
    const usuarioCols = (await db.all("PRAGMA sys.table_info(usuarios)")).map((c: any) => c.name);
    if (!usuarioCols.includes('cargo'))
      await db.exec("ALTER TABLE sys.usuarios ADD COLUMN cargo TEXT");
    if (!usuarioCols.includes('telefono'))
      await db.exec("ALTER TABLE sys.usuarios ADD COLUMN telefono TEXT");
    if (!usuarioCols.includes('documento'))
      await db.exec("ALTER TABLE sys.usuarios ADD COLUMN documento TEXT");
    /*
     * `marca` limita una cuenta a una linea de negocio.
     *
     * La tabla de usuarios es UNA y las dos aplicaciones la comparten, asi que
     * hasta ahora cualquier cuenta entraba a los dos paneles. Eso valia cuando
     * todos los puestos eran de la empresa entera; deja de valer con el primero
     * que es de una marca: quien lleva prospectos solares no tiene por que ver
     * el embudo comercial del negocio de software.
     *
     * El valor por defecto es 'ambas', que es lo que tenian todas las cuentas
     * existentes: la migracion no le quita el acceso a nadie.
     */
    if (!usuarioCols.includes('marca'))
      await db.exec("ALTER TABLE sys.usuarios ADD COLUMN marca TEXT NOT NULL DEFAULT 'ambas'");
    // Cuándo cambió la contraseña, en segundos: lo que se abrió con la anterior deja de servir.
    if (!usuarioCols.includes('clave_en'))
      await db.exec("ALTER TABLE sys.usuarios ADD COLUMN clave_en INTEGER");
    if (!usuarioCols.includes('doble'))
      await db.exec("ALTER TABLE sys.usuarios ADD COLUMN doble TEXT; ALTER TABLE sys.usuarios ADD COLUMN doble_paso INTEGER; ALTER TABLE sys.usuarios ADD COLUMN doble_respaldo TEXT");

    const columns = await db.all("PRAGMA table_info(quotes)");
    const columnNames = columns.map(c => c.name);
    
    const alterQueries = [];
    if (!columnNames.includes('status')) alterQueries.push("ALTER TABLE quotes ADD COLUMN status TEXT DEFAULT 'Pendiente de contacto';");
    if (!columnNames.includes('priority')) alterQueries.push("ALTER TABLE quotes ADD COLUMN priority TEXT DEFAULT 'Media';");
    if (!columnNames.includes('followUpDate')) alterQueries.push("ALTER TABLE quotes ADD COLUMN followUpDate DATETIME;");
    if (!columnNames.includes('assignedTo')) alterQueries.push("ALTER TABLE quotes ADD COLUMN assignedTo TEXT;");
    if (!columnNames.includes('projectType')) alterQueries.push("ALTER TABLE quotes ADD COLUMN projectType TEXT;");
    // Campos propios de Voltac Energy. Se declaran en el nucleo para que la
    // forma del prospecto sea una sola aunque cada marca use un subconjunto.
    if (!columnNames.includes('modality')) alterQueries.push("ALTER TABLE quotes ADD COLUMN modality TEXT;");
    if (!columnNames.includes('consumption')) alterQueries.push("ALTER TABLE quotes ADD COLUMN consumption REAL;");
    if (!columnNames.includes('address')) alterQueries.push("ALTER TABLE quotes ADD COLUMN address TEXT;");
    if (!columnNames.includes('installType')) alterQueries.push("ALTER TABLE quotes ADD COLUMN installType TEXT;");
    if (!columnNames.includes('location')) alterQueries.push("ALTER TABLE quotes ADD COLUMN location TEXT;");
    if (!columnNames.includes('objective')) alterQueries.push("ALTER TABLE quotes ADD COLUMN objective TEXT;");
    if (!columnNames.includes('gridType')) alterQueries.push("ALTER TABLE quotes ADD COLUMN gridType TEXT;");
    if (!columnNames.includes('filePath')) alterQueries.push("ALTER TABLE quotes ADD COLUMN filePath TEXT;");
    // Cómo terminó: cuándo se cerró y, si se perdió, por qué.
    // Energy nació sin estas tres, que usan la ficha del lead y la del cliente.
    for (const c of ['company', 'requirement', 'budget']) if (!columnNames.includes(c)) alterQueries.push(`ALTER TABLE quotes ADD COLUMN ${c} TEXT;`);
    if (!columnNames.includes('closedAt')) alterQueries.push("ALTER TABLE quotes ADD COLUMN closedAt DATETIME;");
    if (!columnNames.includes('lostReason')) alterQueries.push("ALTER TABLE quotes ADD COLUMN lostReason TEXT;");
    /*
     * El consumo PICO, aparte del que escribe la persona en el formulario.
     *
     * No son lo mismo y confundirlos dimensiona mal: `consumption` es lo que el
     * prospecto recuerda de un mes cualquiera, y el pico es el mes mas alto de
     * los ultimos seis, que es sobre el que se dimensiona para que el sistema
     * le sirva tambien en el mes mas caliente. Sale de la factura --leida por
     * el modelo o escrita a mano al resolver una tarea-- nunca de la memoria
     * del cliente.
     */
    if (!columnNames.includes('consumoPicoKwh')) alterQueries.push("ALTER TABLE quotes ADD COLUMN consumoPicoKwh REAL;");
    // Proyectos: metricas propias de Energy
    const projCols = (await db.all("PRAGMA table_info(projects)")).map((c: any) => c.name);
    if (!projCols.includes('reductionPercent')) alterQueries.push("ALTER TABLE projects ADD COLUMN reductionPercent TEXT;");
    if (!projCols.includes('roiRange')) alterQueries.push("ALTER TABLE projects ADD COLUMN roiRange TEXT;");
    if (!projCols.includes('gallery')) alterQueries.push("ALTER TABLE projects ADD COLUMN gallery TEXT DEFAULT '[]';");
    const newsCols = (await db.all("PRAGMA table_info(news_entries)")).map((c: any) => c.name);
    if (!newsCols.includes('fuentes')) alterQueries.push("ALTER TABLE news_entries ADD COLUMN fuentes TEXT;");
    // Lo que necesitan los buscadores y los asistentes de IA para citar un artículo, y con qué
    // color y sobre qué tema sale. Lo que ya estaba publicado sigue igual con todo esto vacío.
    for (const col of ['resumen', 'descripcion', 'portada_alt', 'tono', 'tema', 'tipo']) {
      if (!newsCols.includes(col)) alterQueries.push(`ALTER TABLE news_entries ADD COLUMN ${col} TEXT;`);
    }
    // La vista previa de lo que se está escribiendo, sin guardarlo: una por persona.
    alterQueries.push("CREATE TABLE IF NOT EXISTS news_previas (usuario TEXT PRIMARY KEY, datos TEXT NOT NULL, creada DATETIME DEFAULT CURRENT_TIMESTAMP);");

    for (const q of alterQueries) {
      await db.exec(q);
    }

    // Migrate acc_quotes — add columns that may not exist on pre-existing DBs
    const accQuoteCols = await db.all("PRAGMA conta.table_info(acc_quotes)");
    const accQuoteColNames = accQuoteCols.map((c: any) => c.name);
    const accQuoteMigrations: string[] = [];
    if (!accQuoteColNames.includes('converted_invoice_id'))
      accQuoteMigrations.push("ALTER TABLE conta.acc_quotes ADD COLUMN converted_invoice_id INTEGER;");
    if (!accQuoteColNames.includes('version'))
      accQuoteMigrations.push("ALTER TABLE conta.acc_quotes ADD COLUMN version INTEGER DEFAULT 1;");
    // Notas y condiciones: la factura ya las tenia y la cotizacion, que es la que lee el cliente, no.
    if (!accQuoteColNames.includes('notes'))
      accQuoteMigrations.push("ALTER TABLE conta.acc_quotes ADD COLUMN notes TEXT;");
    if (!accQuoteColNames.includes('terms'))
      accQuoteMigrations.push("ALTER TABLE conta.acc_quotes ADD COLUMN terms TEXT;");
    for (const q of accQuoteMigrations) { await db.exec(q); }

    // Datos de la empresa que salen impresos en cotizaciones y facturas.
    await db.exec("CREATE TABLE IF NOT EXISTS conta.acc_ajustes (clave TEXT PRIMARY KEY, valor TEXT NOT NULL)");

    // Migrate acc_invoices — ensure notes and terms columns exist
    const accInvCols = await db.all("PRAGMA conta.table_info(acc_invoices)");
    const accInvColNames = accInvCols.map((c: any) => c.name);
    const accInvMigrations: string[] = [];
    if (!accInvColNames.includes('notes'))
      accInvMigrations.push("ALTER TABLE conta.acc_invoices ADD COLUMN notes TEXT;");
    if (!accInvColNames.includes('terms'))
      accInvMigrations.push("ALTER TABLE conta.acc_invoices ADD COLUMN terms TEXT;");
    for (const q of accInvMigrations) { await db.exec(q); }

    /*
     * Lo que une los documentos entre si. Una factura sabe de que cotizacion salio y que parte
     * cobra; un pago, cuanto se quedo el cliente en retenciones; y una cotizacion, de que
     * prospecto viene («systems:12», porque la contabilidad es una sola para todas las marcas).
     */
    for (const [tabla, columnas] of Object.entries({
      acc_quotes: { lead_ref: "TEXT", propuesta: "TEXT" },
      /* Por cuál marca llegó. Vacío, de antes de que hubiera dos paneles: es de Systems. */
      acc_clients: { marca: "TEXT", ...FISCAL },
      acc_suppliers: FISCAL,
      acc_payments: { withheld: "REAL DEFAULT 0", trm: "REAL" },
      /* De qué cuenta salió o a cuál entró; un traslado tiene las dos. */
      acc_transactions: { banco_id: "INTEGER", banco_destino: "INTEGER", trm: "REAL", tercero_ref: "TEXT", huella: "TEXT" },
      acc_invoices: {
        account_id: "INTEGER", quote_id: "INTEGER", quote_pct: "REAL",
        concepto: "TEXT", retenciones: "TEXT", retenido: "REAL DEFAULT 0", trm: "REAL", clase: "TEXT", medio_pago: "TEXT", cufe: "TEXT",
      },
    })) {
      const hay = (await db.all(`PRAGMA conta.table_info(${tabla})`)).map((c: any) => c.name);
      for (const [columna, tipo] of Object.entries(columnas)) {
        if (!hay.includes(columna)) await db.exec(`ALTER TABLE conta.${tabla} ADD COLUMN ${columna} ${tipo}`);
      }
    }
    await db.exec(`
      CREATE TABLE IF NOT EXISTS conta.acc_notas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        invoice_id INTEGER NOT NULL REFERENCES acc_invoices(id),
        numero TEXT NOT NULL,
        fecha TEXT NOT NULL,
        motivo TEXT NOT NULL,
        detalle TEXT NOT NULL DEFAULT '',
        base REAL NOT NULL,
        iva REAL NOT NULL DEFAULT 0,
        total REAL NOT NULL,
        estado TEXT NOT NULL DEFAULT 'Vigente',
        creado_por TEXT,
        creado_en DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS conta.acc_notas_factura ON acc_notas (invoice_id);
      CREATE TABLE IF NOT EXISTS conta.acc_bancos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL,
        clase TEXT NOT NULL,
        numero TEXT NOT NULL DEFAULT '',
        activa INTEGER NOT NULL DEFAULT 1
      );
      -- Lo que no nace de una factura ni de un movimiento: saldos con los que se empieza, ajustes del contador.
      CREATE TABLE IF NOT EXISTS conta.acc_comprobantes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        numero TEXT NOT NULL,
        clase TEXT NOT NULL,
        fecha TEXT NOT NULL,
        detalle TEXT NOT NULL,
        lineas TEXT NOT NULL,
        estado TEXT NOT NULL DEFAULT 'Vigente',
        creado_por TEXT,
        creado_en DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      -- Los informes que cada quien arma con sus columnas y filtros.
      CREATE TABLE IF NOT EXISTS conta.acc_vistas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL,
        informe TEXT NOT NULL,
        ajustes TEXT NOT NULL,
        creado_en DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      INSERT INTO conta.acc_bancos (nombre, clase)
        SELECT 'Cuenta de la empresa', 'ahorros' WHERE NOT EXISTS (SELECT 1 FROM conta.acc_bancos)
        UNION ALL SELECT 'Caja (efectivo)', 'caja' WHERE NOT EXISTS (SELECT 1 FROM conta.acc_bancos);
    `);
    // Las que se convirtieron antes de que se guardara de donde venian.
    await db.exec(`
      UPDATE conta.acc_invoices
      SET quote_pct = 100, quote_id = (SELECT q.id FROM conta.acc_quotes q WHERE q.converted_invoice_id = acc_invoices.id)
      WHERE quote_id IS NULL AND id IN (SELECT converted_invoice_id FROM conta.acc_quotes)
    `);

    // Migrate acc_calendar_events — add priority and color columns
    const accCalCols = await db.all("PRAGMA conta.table_info(acc_calendar_events)");
    const accCalColNames = accCalCols.map((c: any) => c.name);
    if (!accCalColNames.includes('priority'))
      await db.exec("ALTER TABLE conta.acc_calendar_events ADD COLUMN priority TEXT DEFAULT 'Media';");
    if (!accCalColNames.includes('color'))
      await db.exec("ALTER TABLE conta.acc_calendar_events ADD COLUMN color TEXT;");
    /* Antes se sembraba aqui una clave de API fija ('voltac_sk_default123').
       Estaba en el repositorio, o sea que cualquiera podia leer y escribir
       prospectos por la API de ingesta. Las claves ahora se crean a mano desde
       Configuracion y no existe ninguna por defecto. */

    // Seed base para plan de cuentas
    const accountsCount = await db.get('SELECT COUNT(*) as count FROM conta.acc_accounts');
    if (accountsCount && accountsCount.count === 0) {
      await db.exec(`
        INSERT INTO conta.acc_accounts (code, name, type) VALUES 
        ('1', 'Activo', 'Activo'),
        ('11', 'Efectivo y Equivalentes', 'Activo'),
        ('13', 'Deudores (Cuentas por Cobrar)', 'Activo'),
        ('2', 'Pasivo', 'Pasivo'),
        ('21', 'Obligaciones Financieras', 'Pasivo'),
        ('22', 'Proveedores (Cuentas por Pagar)', 'Pasivo'),
        ('24', 'Impuestos por Pagar', 'Pasivo'),
        ('3', 'Patrimonio', 'Patrimonio'),
        ('31', 'Capital Social', 'Patrimonio'),
        ('4', 'Ingresos', 'Ingreso'),
        ('41', 'Ingresos Operacionales', 'Ingreso'),
        ('5', 'Gastos', 'Egreso'),
        ('51', 'Gastos de Administración', 'Egreso'),
        ('52', 'Gastos de Ventas', 'Egreso'),
        ('6', 'Costos de Ventas', 'Costo');
      `);
    }
    /*
     * Las cuentas del plan colombiano (PUC) que usa casi cualquier empresa de servicios. Con
     * solo «Gastos de Administración» un informe por categorias no dice en que se fue la plata.
     * El codigo es unico: si alguien apaga o renombra una, no vuelve a aparecer.
     */
    await db.exec(`
      INSERT OR IGNORE INTO conta.acc_accounts (code, name, type) VALUES
      ('4155', 'Servicios de software y consultoría', 'Ingreso'),
      ('42', 'Otros ingresos', 'Ingreso'),
      ('5105', 'Gastos de personal', 'Egreso'),
      ('5110', 'Honorarios', 'Egreso'),
      ('5115', 'Impuestos', 'Egreso'),
      ('5120', 'Arrendamientos', 'Egreso'),
      ('5135', 'Servicios (internet, servidores, energía)', 'Egreso'),
      ('5155', 'Gastos de viaje', 'Egreso'),
      ('5195', 'Gastos diversos', 'Egreso'),
      ('53', 'Gastos financieros', 'Egreso'),
      ('61', 'Costo de los servicios prestados', 'Costo');
    `);
    for (const [codigo, nombre, clase] of PUC) {
      await db.run("INSERT OR IGNORE INTO conta.acc_accounts (code, name, type) VALUES (?, ?, ?)", [codigo, nombre, clase]);
    }
  }
  return db;
}
