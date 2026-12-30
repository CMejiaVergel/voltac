# ESTADO — voltac\plataforma-voltac

> Bitácora para retomar el trabajo con un asistente de IA. Léela al empezar; actualízala al terminar.
> Instrucciones generales: `Desktop\VOLTAC_DEV\AGENTS.md`.

## Resumen
_(Qué es el proyecto en 2-3 líneas. Completar en la primera sesión.)_

## Estado actual
- Fase / versión:
- **2026-12-30, rama `feat/contabilidad-completa` (sigue a `feat/energy-panel`), PUBLICADA ese día en Systems y Energy (b480496).** Volver atrás: rama `feat/energy-panel` (73479c0) y `/root/next-{systems,energy}-73479c0`; las bases de antes, en `/root/datos-73479c0`. El mismo día se vaciaron los registros contables viejos con permiso del dueño (clientes, proveedor, movimientos, facturas y cotizaciones); copia en `/root/antes-de-limpiar-20261230`. Después se borraron también seis recordatorios viejos del calendario. Quedó el plan de cuentas. Contabilidad con libro contable por partida doble, veinte informes con filtros y vistas guardadas, estados financieros en PDF y Excel, retenciones según el RUT, notas crédito, Caja y bancos con lectura del extracto, Contador (paquete, saldos iniciales, ajustes y cierre), propuesta comercial y asistente que deja listos los documentos para aprobar. Todo en `packages/core/src/accounting`; las herramientas del asistente, en `apps/systems/src/lib/asistente/contables.ts`.
  - Al publicar: compilar y reiniciar **los dos** paneles y además el servicio `voltac-asistente-panel` (cambió su prompt). La base se actualiza sola, solo agrega tablas y columnas.
  - Las tarifas (`impuestos.ts`) son las vigentes al 30 dic 2026: Decreto 572 de 2025, demandado. Se corrigen en Contabilidad › Configuración sin tocar código.
  - La factura del panel no es electrónica. Los campos y los motivos de nota ya siguen lo que pide la API de Factus v2; falta la resolución de numeración, la firma y las claves.
- En producción: https://voltac.com.co. Desde el 30 de diciembre de 2026 el servidor corre `feat/contabilidad-completa`; antes, `feat/energy-panel` (73479c0), que sigue a `feat/web-quantycs` (antes b4aaecd desde el 29 de diciembre, con el panel rediseñado, cambios de funciones en los demás módulos y el editor de noticias nuevo), que incluye `feat/web-narrativa`, `feat/web-interfaz`, `main` y todo el código de `feat/meetings` (hasta ad62620; lo posterior son notas). La rama del sitio público cambia a menudo: antes de desplegar, mirar cuál corre con `git branch --show-current` en `/var/www/voltac-systems`.
- `feat/meetings` ya tiene unida `feat/web-quantycs` hasta b4aaecd (2026-12-29). **Antes de desplegar desde aquí, mirar si el sitio avanzó y volver a unirla**: si no, el sitio público y el panel vuelven a una versión anterior.
- `apps/systems/src/app/(sitio)`, `apps/systems/src/components/sitio` y `apps/systems/src/content` los trabaja otra sesión: no editarlos desde aquí.
- El panel tiene estilo nuevo (clases `pnl-…`, reglas en `apps/systems/src/components/panel`). En Meetings solo cambió lo visual. Las tablas y ventanas nuevas deben usar esas clases para verse bien en celular; está explicado en el `ESTADO.md` de `feat/web-quantycs`.
- En `feat/web-quantycs`, las acciones de servidor nuevas comprueban el rol con `conPermiso("/admin/…")` (`packages/core/src/permiso.ts`), y hay piezas compartidas: `dialogos.tsx`, `piezas.tsx`, `fechas.ts` y `texto.ts`.
- 2026-12-26: Meetings probado con el código de esa rama y datos temporales (acta, pendientes al calendario, mover fecha, rehacer y borrar): funciona.
- `npm run build` de Systems corre primero `scripts/estilos-repetidos.mjs` y se detiene si una clase CSS tiene reglas en dos grupos de páginas del sitio público.
- **2026-12-28: el asistente no entró a la mentoría de las 11:00.** Pidió entrar a las 10:59, nadie lo admitió, Meet lo devolvió a la portada, volvió a pedir entrada y desistió a las 11:14 (`ESPERA_SALA_MIN`, 15). La reunión iba hasta las 11:55 y no estaba en el calendario de su cuenta. Sin transcripción. **Corregido, sin desplegar:** pide entrada hasta la hora de fin (mínimo 15 min) y vuelve a pedirla cuando Meet lo devuelve a la portada; se rinde si lo rechazan o si empieza otra reunión. Hay que desplegar el panel y el asistente, porque la hora de fin la envía el panel.
- El formulario del sitio acepta solo teléfono: en ese caso `quotes.email` guarda el texto «No dejó correo». Hoy el panel solo lo muestra, busca y exporta; si algo llega a escribir a ese correo, debe saltarse ese valor.
- Funciona: 
- Roto / pendiente: tres cotizaciones y tres facturas (dos de ellas anuladas) perdieron sus ítems con el error anterior y no hay copia de donde recuperarlos. Conservan el total; al editarlas, la ventana propone un renglón con ese valor.

## Siguiente paso
Usar el asistente en una reunión de Meet con varias personas reales, cada una en su cuenta, y probar el chat del panel en producción; después Teams y Zoom. Si va bien, fusionar `feat/web-quantycs` (que ya incluye `feat/meetings`) en `main` y volver el servidor a `main`.

Sitio público: cambiar las fotos de referencia (primero la del equipo) y verlo en un iPhone real.

## Decisiones tomadas
- 

## Cómo arrancar
```bash
npm install
# ver README.md
```

## Bitácora
### 2026-12-29 — Panel de Energy y proyectos fotovoltaicos (rama `feat/energy-panel`, publicado)
- El panel, la gestión, el calendario, los avisos y los leads pasaron de `apps/systems` a `packages/core`; cada marca solo define su menú, su logo y sus rutas. El correo se conecta con `panel/correo.ts` y Energy no lo registra.
- Lo solar está en `packages/core/src/gestion/solar` (tablas `fv_*`, en la base de Energy).
- **Systems y Energy corren desde el mismo directorio del servidor:** al cambiar el núcleo hay que compilar, ensayar y reiniciar los dos.
- Volver atrás: `git switch --detach f76a2e0`, devolver `/root/next-energy-f76a2e0` y `/root/next-systems-f76a2e0` a sus `.next` y reiniciar `voltac-energy` y `voltac-systems`. Las bases de antes están en `/root/datos-f76a2e0`.

### 2026-12-29 — El panel como centro de control (rama `feat/web-quantycs`, publicado)
- **Menú de diez:** Inicio, Correo, Calendario, Asistente, Clientes, Proyectos, Reuniones, Contabilidad, Página web y Ajustes. Los proyectos que se muestran en el sitio quedaron en Página web (`/admin/proyectos`); los que se están haciendo, en `/admin/gestion`. `/admin/contenido` lleva al calendario.
- **Calendario único** (`lib/calendario`): no guarda nada propio salvo los recordatorios; lee cada módulo y mover una cita la cambia allá.
- **Clientes** (`lib/gestion/clientes.ts`): una ficha por empresa que une leads, contabilidad, correos, proyectos y tickets. **Proyectos** (`lib/gestion/proyectos.ts`): cronograma, tablero, usuarios, bitácora y tickets.
- **Correo** (`lib/bandeja`, base `systems/correo.db`): lee y envía por la API de Zoho. Desde el 70 % del cupo muda los correos más viejos a `systems/correo/`: copia, comprueba tamaño y huella, anota y solo entonces borra en Zoho. Se siguen viendo igual. **Esa carpeta es la única copia**: `scripts/backup.sh` la guarda aparte, sin borrar nunca.
- **Asistente** (`lib/asistente`, base `systems/asistente.db`, servicio `asistente-panel/`): solo del dueño. Claude corre sin archivos, consola ni internet; lee el panel por MCP con una llave por pregunta y lo que cambia algo queda como propuesta para aprobar.
- **Verificación en dos pasos** (`usuarios/doble.ts`): cada quien la activa en «Contraseña y seguridad». La sesión lleva la marca `dos`; sin ella no vale, aunque venga del panel de Energy con la versión anterior.
- **Ojo con los estilos:** en producción el CSS de cada página puede cargar antes que `piezas.css`. Lo que lo cambie necesita más especificidad; en desarrollo no se nota.
### 2026-12-29 — Correos: entrega del PDF, contactos y envíos (rama `feat/web-quantycs`)
- **Entrega:** el PDF de la tabla ISA 5.1 ya no está en `public/`, sino en `apps/systems/recursos/`. Se pide con el correo en el artículo del P&ID (`PedirDocumento.tsx`) y llega adjunto y con un enlace firmado. La dirección vieja redirige al formulario.
- **Mientras no haya un buzón conectado** se guarda el correo igual y la descarga aparece en la misma página: nadie se queda sin el documento.
- **Panel → Correos** (solo propietario): envíos, contactos, plantillas y ajustes. Código en `src/app/admin/correos` y `src/lib/correos`; tablas `correo_*` en la base de la marca.
- **La cola** (`lib/correos/cola.ts`) la enciende `instrumentation.ts`: revisa cada 20 s, saca 5 por tanda y respeta un máximo por día, con el 10 % reservado para los documentos. Un reinicio no repite correos. Es para un solo proceso: con PM2 en `cluster` saldrían repetidos.
- **Servicio de envío:** Resend por SMTP (o cualquier buzón). Resend acepta todo y avisa después, así que los rebotes y las quejas llegan a `/api/correos/avisos`, firmados.
- **La clave del servicio** se escribe en Panel → Correos → Ajustes y queda cifrada con una clave que sale de `ADMIN_SESSION_SECRET`. Si ese secreto cambia, hay que volver a escribirla y los enlaces de baja ya enviados dejan de servir.
- **Permiso (ley 1581):** la casilla es obligatoria y se guardan el texto y la fecha. Todo correo lleva cómo darse de baja.
- Un documento nuevo se agrega en `lib/correos/recursos.ts`, con su plantilla en `iniciales.ts`.
- **Para probar sin enviar nada:** `CORREOS_DE_PRUEBA=1` y un servidor de mentira en 127.0.0.1. No poner esa variable en producción.
- Al desplegar hay que instalar dependencias antes de construir (entra `nodemailer`).
- Probado en la copia local. **Sin probar:** un envío real por Resend (rechaza bien una clave falsa).
### 2026-12-29 — Noticias ahora es Blog, menú completo, tabla ISA 5.1 y videos en los artículos

- **Blog:** `/noticias` pasó a `/blog` y la dirección anterior redirige. En el panel la sección sigue en `/admin/news`.
- **Menú:** en computador se ve completo y es el mismo en todas las páginas; en celular se despliega.
- **`/blog/que-es-un-pid`** tiene la tabla de símbolos ISA 5.1 con buscador y su PDF en `/sitio/isa/`.
- **Videos propios:** el bloque «Video» acepta `/api/uploads/news/<nombre>.mp4`, con foto y duración. Se entregan por partes (respuesta 206), porque el iPhone no los reproduce de otra forma, y salen en los datos estructurados como `VideoObject`.
- **Los videos no están en git.** Viven en `uploads/systems/news` del servidor, como `video-<artículo>-v1.mp4`. El navegador los guarda para siempre: al cambiar uno, subirlo con otro nombre (`-v2`) y cambiar el enlace del bloque.
- Fuentes y guiones: `_herramientas/creador-contenido/pagina-web/blog/videos`. Salieron sin voz; falta grabarla en ElevenLabs cuando se aprueben los guiones.

### 2026-12-28 — La pieza «¿Qué dice esa etiqueta?» se dañaba al llegar navegando (rama `feat/web-quantycs`)
- **Causa:** al pasar de una página a otra sin recargar, los estilos de la anterior siguen cargados. La pieza de `/noticias/que-es-un-pid` y la escena de Mantenimiento del inicio usaban la misma clase, `.etiqueta`; las barras de las gráficas y las de la escena de los informes, `.barra`. Abierta directo, la página se veía bien; llegando desde el inicio, no. También al revés: después de ese artículo, la etiqueta amarilla del inicio salía angosta.
- **Arreglo:** en los artículos pasaron a llamarse `.instrumento` y `.barras__valor`.
- **Para que no se repita:** `npm run build` corre primero `scripts/estilos-repetidos.mjs` y se detiene si una clase tiene reglas en dos grupos de páginas (`escenas`, `servicios`, `contacto`, `lectura`, `articulo`). Un grupo nuevo de páginas se agrega en `GRUPOS`.
- **Al revisar una página, llegar también navegando desde el inicio**, no solo abriendo su dirección. Lo compara `arrastre.mjs` (`_herramientas/creador-contenido/pagina-web/noticias/pruebas`).
- Publicado el 28-dic-2026 (2d42f59), después de un ensayo en el servidor con una copia de los datos reales: 79 comprobaciones. En vivo, los diez artículos y las páginas principales se ven igual de las dos formas.
- `Guides/search_console_setup.md` se rehízo con los pasos comprobados en la ayuda de Google y de Hostinger.
- Para volver atrás: en `/var/www/voltac-systems`, `git switch --detach bedfc17`, sustituir `apps/systems/.next` por `/root/voltac-systems-next-bedfc17` y `pm2 restart voltac-systems`.

### 2026-12-26 — Noticias: editor nuevo y diez artículos (rama `feat/web-quantycs`)
- **Los artículos viven en la base** (`news_entries`) y se cambian desde el panel, en Noticias. Los diez se subieron primero por ese mismo editor en una copia y después se cargaron en el servidor con un guion que solo agrega.
- **El editor** (`app/admin/news`): pestañas Escribir, Portada y datos, Revisar y Ver. Cuatro plantillas y 13 bloques (recuadro, pasos, línea de tiempo, lista, fórmula, cifras, tabla, gráfica, foto, interactivo, video, Quantycs y preguntas). «Revisar» dice qué falta y lleva al campo; sin eso no se puede publicar. «Ver» muestra el artículo ya puesto en la página, solo para quien tiene sesión. Si se cierra la ventana, al volver ofrece recuperar lo escrito. Se pueden pegar tablas de Excel.
- **Dónde está cada cosa:** los bloques, sus campos y su versión en texto, en `lib/articulo/bloques.ts`; cómo se ven, en `components/sitio/articulo/Bloque.tsx`; las 13 piezas que se tocan, en `articulo/interactivos`, y sus textos, en `lib/articulo/piezas.ts`. Un bloque nuevo se agrega en los dos primeros; una pieza nueva, en los dos últimos.
- **En la base, un bloque es** `<div data-bloque="tipo" data-datos="…">` dentro del cuerpo. El texto se limpia al leer (`cuerpo.ts`), no solo al guardar.
- **Para Google y los asistentes de IA:** respuesta corta al comienzo, datos estructurados (`esquema.ts`), mapa del sitio, `/noticias/rss.xml`, `/llms.txt`, `/llms-full.txt` y cada artículo en texto simple en `/noticias/<slug>/texto.md`. Lo interactivo también está escrito, para quien no lo puede tocar y para los buscadores.
- **3D:** caldera, parque industrial y taller se dibujan en su propio hilo. Si el equipo no puede, queda el texto.
- **Datos:** seis columnas nuevas en `news_entries` (`resumen, descripcion, portada_alt, tono, tema, tipo`) y la tabla `news_previas`. Solo se agregan; Energy no las usa.
- **En `packages/core`:** en `piezas.tsx`, Escape cierra solo la ventana de arriba y, si falta un dato, el aviso se trae a la vista. En `uploads/foto-noticia.ts`, el tamaño de las fotos.
- **Al escribir una noticia que cite una norma o una cifra:** enlace a la fuente. Lo que se puede decir de Quantycs y lo que no, en `_herramientas/creador-contenido/pagina-web/noticias/PROPUESTAS.md`.
- Publicado el 26-dic-2026 (bedfc17), después de un ensayo en el servidor con una copia de los datos reales: 181 comprobaciones. Falta verlo en un iPhone real.
- **Pendiente:** registrar el sitio en Google Search Console (`Guides/search_console_setup.md`); hoy no está verificado. Las piezas `tres-formas` y `taller`, cuando van antes del primer subtítulo, y el vistazo de Digital Twins saltan un nivel de título; solo lo nota un lector de pantalla.
- Para volver atrás: en `/var/www/voltac-systems`, `git switch --detach 4ac33de`, sustituir `apps/systems/.next` por `/root/voltac-systems-next-4ac33de` y `pm2 restart voltac-systems`. Hay copia de las bases de antes del cambio en `/root/voltac-datos-4ac33de`.

### 2026-12-26 — Cada módulo del panel, de principio a fin (rama `feat/web-quantycs`)
- **Venta:** cotización → factura → pago → ingreso. Una cotización aceptada se factura toda o por partes (anticipo y saldo). La factura sale en borrador, se marca enviada y se cobra con uno o varios pagos, con las retenciones aparte. «Convertida», «Parcialmente pagada» y «Pagada» no se ponen a mano: salen de lo que pasa en el documento siguiente (`accounting/ciclo.ts`). Nada se borra: se anula, y no se puede si ya tiene pagos o facturas vivas.
- **Compra:** factura recibida (a mano o desde un PDF) → pago → egreso, con su categoría.
- **Totales:** los calcula siempre el servidor (`accounting/comun.ts`), y toda escritura de contabilidad va en `enTransaccion`. Un movimiento que viene de un pago se corrige desde la factura.
- **Informes** (antes «Reportes»; el Dashboard quedó dentro de Resumen): resultados del periodo, cartera por edades, IVA e ingresos y egresos por categoría, con Excel. **Configuración** guarda los datos de la empresa que salen impresos, el plazo de pago y las categorías.
- **Leads:** una sola lista de etapas para el tablero, la ficha y el asistente (`prospectos/etapas.ts`). Cada etapa pide lo que necesita (fecha de reunión, seguimiento o motivo de pérdida) y la ficha dice qué sigue. Una cotización enviada mueve su lead sola. Lo borrado va a la Papelera de Ajustes.
- **Usuarios:** editar, activar y desactivar, contraseña inicial, «Cambiar mi contraseña» para cada quien y registro de actividad. Al cambiar una contraseña se cierran las sesiones abiertas con la anterior.
- **Noticias y proyectos:** borrador con vista previa privada, programar, publicar y quitar. Las fotos se achican en el navegador antes de subir, así que las del celular ya no fallan por peso. **Analítica** separa visitas, tiempo y contactos, y no cuenta la vista previa. **Contenido** agrupa por día y se marca hecho de un toque.
- **Permisos:** las acciones de servidor comprueban el rol con `conPermiso` (`permiso.ts`); antes solo lo hacía la página. Lo que no le toca a alguien, o no existe, muestra «Esta pantalla no existe» con el menú a mano.
- **Datos:** solo se agregan columnas y la tabla `acc_ajustes` (ver `db.ts`). Energy sigue con su compilación anterior sobre las mismas bases.
- **Al escribir código nuevo:** una función que use el servidor no puede vivir en un archivo `"use client"` (por eso existen `texto.ts`, `fechas.ts` y `comun.ts`), y una ruta nueva necesita su puente en `apps/systems` y en `apps/energy`.
- Probado en una copia con datos inventados: 108 comprobaciones de cuentas contra la API y cada módulo con clics y toques reales, en computador y en celular. Los PDF también cambiaron: llevan la imagen nueva.
- Publicado el 26-dic-2026 (4ac33de), después de un ensayo en el servidor con una copia de los datos reales: 79 comprobaciones de páginas, documentos y PDF.
- Para volver atrás: en `/var/www/voltac-systems`, `git switch --detach 6db9baa`, sustituir `apps/systems/.next` por `/root/voltac-systems-next-6db9baa` y `pm2 restart voltac-systems`. Las columnas nuevas no estorban a la versión anterior. Hay copia de las bases de antes del cambio en `/root/voltac-datos-6db9baa`.

### 2026-12-26 — El panel con la imagen de la página nueva (rama `feat/web-quantycs`)
- **Solo cambia cómo se ve.** Las API, los datos, los permisos y las acciones son los mismos. En `packages/core` solo se agregaron clases (`pnl-…`), etiquetas (`data-t`, `data-rol`, `aria-label`) y algún botón de cerrar: en Voltac Energy no hacen nada, porque sus reglas viven en `apps/systems/src/components/panel`.
- **Dónde está:** `panel.css` (armazón, campos y botones), `piezas.css` (tablas, ventanas, calendarios, gráficas), `inicio.css` (entrada e inicio), `secciones.ts` (el color de cada sección) y `Panel.tsx` (barra lateral en computador; barra de abajo, hoja de secciones y barra de arriba en celular). La letra es la misma del sitio (`components/letra.ts`).
- **En celular es una aplicación:** las tablas se vuelven tarjetas (el nombre de cada dato sale de `data-t`), las ventanas suben desde abajo y se cierran con la equis, tocando fuera o arrastrándolas; las acciones quedan a un dedo. Arriba y abajo se respetan la muesca y la barra del iPhone. La hora se ve en blanco, así que lo que quede debajo tiene que ser oscuro.
- **Al agregar una tabla o una ventana:** `pnl-tabla` con `data-t` en cada celda; `pnl-fondo` y `pnl-hoja` con `pnl-hoja-cab`, `pnl-hoja-cuerpo` y `pnl-hoja-pie`.
- **Aplicación instalada:** íconos, color de arranque y pantalla sin conexión con el azul de la marca. Si cambia un ícono sin cambiar su nombre, subir `VERSION` en `public/sw.js`.
- Probado con clics y toques reales en una copia con datos inventados: entrar y salir, permisos de los cinco roles, leads, proyectos, noticias, contabilidad, agenda, reuniones, usuarios y asistente. En 9 tamaños de pantalla nada se sale del ancho. Falta verlo en un iPhone real.
- Se borraron `quantycs.mp4` y `quantycs-vertical.mp4`, la versión anterior del video.
- Para volver atrás: en `/var/www/voltac-systems`, sustituir `apps/systems/.next` por `/root/voltac-systems-next-5e36840` y `pm2 restart voltac-systems`.

### 2026-12-26 — Video de la portada con dos voces (rama `feat/web-quantycs`)
- Dura un minuto y tiene dos narraciones grabadas en ElevenLabs, de mujer y de hombre. Cada visita empieza con una al azar y se cambia con el botón «Voz». La imagen es la misma: un MP4 por voz y formato en `apps/systems/public/video`.
- Transiciones distintas en cada corte, música ambiental propia y solo cinco efectos, siempre por debajo de la voz. Las 18 frases se entienden con todo puesto (transcritas sobre el video final).
- Para volver atrás: `git switch` no hace falta; en `/var/www/voltac-systems`, sustituir `apps/systems/.next` por `/root/voltac-systems-next-c98c629` y `pm2 restart voltac-systems`.

### 2026-12-26 — Textos cortados en iPhone y varias voces para el video (rama `feat/web-quantycs`, publicada)
- **Qué pasaba:** en un iPhone real, los textos de varias ventanas salían corridos y cortados. Safari (y Chrome en iPhone, que usa el mismo motor) se saltaba las escenas lejanas con `content-visibility: auto`, medía sus textos con la ventana todavía sin tamaño y después los pintaba más grandes sin volver a medirlos.
- **Cómo quedó:** en Safari no se salta nada (`sitio.css`). La letra de cada `.ventana` sale de `--q`, el ancho que va a tener, y no de unidades de contenedor. Si falta alto, primero se aprieta y después se quitan cosas enteras, con cortes medidos en emes (`vistazos.css`): nada queda por la mitad ni detrás de la guía.
- **Al cambiar una ventana:** si cambia su ancho, cambiar también su `--q`. No usar `cqw` para el tamaño base de la letra.
- **Voces del video** (`VOCES`, en `Pelicula.tsx`): con dos o más, cada visita empieza con una al azar y arriba del video sale «Voz: Mujer / Hombre». Hoy hay una y el botón no aparece.
- Revisado en un navegador de escritorio que imita celulares, en más de 150 tamaños. Falta confirmarlo en el iPhone.
- El computador queda igual y el panel no cambió.
### 2026-12-25 — Quantycs al frente (rama `feat/web-quantycs`, sale de `feat/web-narrativa`)
- **Qué cambia:** Voltac es la empresa detrás de un software, Quantycs, con cuatro módulos (Tools, Maintenance, Digital Twins y Projects) y programas a la medida. Sale de la opinión de una persona ajena a la empresa: titular muy general, precios que no se entendían, un botón que prometía ver algo y llevaba a un formulario.
- **Portada:** la frase dice qué se controla y cada palabra se ilumina mientras una tableta muestra su módulo. Debajo, un video de un minuto. No se descarga hasta que alguien lo pide y, al terminar, deja a la persona en las preguntas.
- **Vistazos** (`components/sitio/vistazos`): pantallas dibujadas con HTML y datos inventados, cada una con el aviso «Datos de ejemplo». No son capturas del producto y no llevan datos de ningún cliente.
- **3D:** el motor que se abre (`vistazos/motor-piezas.ts`) y la válvula de compuerta (`vistazos/Valvula.tsx`, `public/sitio/valvula/compuerta.bin`, 47 KB), tomada de la biblioteca de equipos de Voltac. Sin gráficos 3D sale una imagen.
- **Sin precios** en toda la página: se dicen en la primera conversación. Sin menciones a ciudades fuera de los textos legales. El contacto va al final; antes no hay botones que saquen del recorrido.
- **Formulario del final** (`contacto/Contactar.tsx`): basta un teléfono o un correo. La tabla `quotes` de Systems exige correo; si falta, se guarda «No dejó correo» y el contacto llega igual al panel.
- El taller de informes salió del inicio y quedó al final de `/servicios`.
- Al acostar el celular, cada escena suelta su dibujo 3D y se ven las imágenes (`apagar`, en `motor/guia.ts`). Una escena que ponga medidas a mano depende de `useGuiada` y las quita al salir, como `Medida.tsx` y `Mantenimiento.tsx`.
- **Lo primero que se ve ya es la portada completa.** Los paneles de la primera parada llevan `data-ve="si"` escrito desde el servidor, las franjas esperan debajo de la pantalla (`--espera`) y el logo nace con la tinta de la portada. Lo que entra y sale a su manera lleva `data-propio`: no se desvanece con lo demás.
- Los enlaces viejos a cada solución siguen funcionando (`formerly`, en `content/services.ts`).
- Publicada el 2026-12-26. Para volver atrás: en `/var/www/voltac-systems`, `git switch feat/web-narrativa`, sustituir `apps/systems/.next` por `/root/voltac-systems-next-f9a484a` y `pm2 restart voltac-systems`.
- Pendiente: cambiar las fotos de referencia por propias y, más adelante, hacer la versión en inglés.
- El video se arma por fuera del repositorio, en `_herramientas/creador-contenido/pagina-web/video-portada` (ver su `LEEME.md`). Para cambiar una voz: `cortar.mjs` y `voces.mjs`.
- El panel y las API no cambiaron.
### 2026-12-24 — Narrativa nueva y recorrido guiado (rama `feat/web-narrativa`, sale de `feat/web-interfaz`)
- **Qué se ofrece:** cinco soluciones, cada una con la pregunta que la empresa ya oye: herramientas y equipos, taller de informes, la planta en una pantalla, avance de obras y programas a la medida. Los textos y los precios están en `content/services.ts` y `content/portafolio.ts`. Salieron pilares, sectores, paquetes y logos de marcas.
- **El inicio va por paradas** (`components/sitio/motor/guia.ts`). Un gesto corto de rueda, panel táctil o dedo, una tecla o la flecha amarilla hacen la animación completa hasta la siguiente parada, siempre con la misma duración. Las paradas, sus nombres y sus tiempos están en `content/recorrido.ts`.
- **Escoger una pregunta deja un camino corto:** esa solución, cómo se empieza, la información, el equipo y el contacto, que llega con la pregunta puesta. Quien solo baja ve todo.
- Una escena nueva se arma con `Escena` y `Respuesta` (`components/sitio/escenas`). Lo que solo se ve en ciertas paradas lleva `data-en`; en pantallas angostas, `data-cel`.
- Los gestos se interpretan en `motor/gestos.ts` por la velocidad de la mano, no por la distancia. La inercia de un panel táctil cuenta como un solo gesto.
- Lo de la próxima parada se dibuja antes de pedirla (`dibujar`, en `motor/guia.ts`): sin eso la primera animación de cada escena se trababa.
- Sin guía (celular acostado, letra ampliada, «reducir movimiento» o sin JavaScript) las mismas escenas se leen de corrido.
- Al girar el celular se pasa de un modo al otro. Lo que mueve una escena lleva `data-mueve`, para que vuelva a su lugar.
- `content/partners.ts` quedó sin uso. No se borró: es contenido anterior y trae nombres de empresas.
- El panel y las API no cambiaron.
- Publicada el 2026-12-24. Para volver atrás: en `/var/www/voltac-systems`, `git switch feat/web-interfaz`, sustituir `apps/systems/.next` por `/root/voltac-systems-next-51929cd` y `pm2 restart voltac-systems`.
- Pendiente: foto del equipo (hoy hay un retrato provisional), probar en un iPhone real y el proyecto de prueba que sigue publicado en `/proyectos`.
### 2026-12-24 — Interfaz del sitio público (rama `feat/web-interfaz`)
- Diseño nuevo en todas las páginas públicas. El inicio es un turno de trabajo, de 5:50 a. m. a 7:00 p. m., con una escena por servicio. Código en `apps/systems/src/components/sitio` y `apps/systems/src/app/(sitio)`.
- El panel, las API, `packages/core` y `content/services.ts` no cambiaron. La entrada del panel quedó idéntica, comparada punto por punto.
- La información es la misma. Salieron las etiquetas pequeñas sobre los títulos, la numeración de los servicios y los enlaces a redes que no existen.
- Cada escena se dibuja en su propio hilo y se prepara en las pausas (`motor/`). Sin WebGL queda la foto; con «reducir movimiento» no hay animación; sin JavaScript se lee todo.
- Las fotos son de referencia. Qué debe mostrar cada una está en `Guides/Imagenes_del_sitio.md` y se cambian con `scripts/foto-sitio.mjs`.
- Para que la primera pantalla salga rápido: los cielos van dibujados en imágenes diminutas (`scripts/cielos-sitio.mjs`; no volver a escribirlos como degradado de CSS) y las secciones de abajo llegan con `data-luego` y se acomodan en los ratos libres (`motor/luego.ts`). Una sección nueva del sitio lleva ese atributo.
- Para volver atrás: en `/var/www/voltac-systems`, `git switch feat/meetings`, sustituir `apps/systems/.next` por `/root/voltac-systems-next-9d75b4d` y `pm2 restart voltac-systems`.
- Pendiente: `/proyectos` muestra un proyecto de prueba, `/noticias` está vacía y el sitio no se ha visto en un iPhone real.
### 2026-12-23 — Módulo Meetings (rama `feat/meetings`)
- Meet lo marca «parece ser un bot» en la sala de espera: se admite desde Personas > tres puntos > Admitir ingreso.
- El panel reconoce como una sola la reunión escrita a mano y la que llega por invitación.
- Calendario cada 30 s; sale 45 s después de quedarse solo (contador de Meet) o con «Sacar al asistente». Mide tokens por reunión y el uso del plan (`/usage`, no gasta). Sin cupo o sesión de Claude la transcripción sigue y el acta espera y se reintenta cada 10 min.
- Asistente instalado en el VPS como servicio `voltac-reuniones` (`/opt/voltac-reuniones`, ver README de `agente-reuniones`). Entra como «Voltac Assistant». Probado en Meet real desde el servidor: detecta el evento al que se invita a su cuenta, entra solo, transcribe, recomienda, sale al quedarse solo y hace el acta con sus pendientes.
- Meet rechaza a invitados sin cuenta en navegador automatizado: el asistente necesita sesión de Google.
- Panel desplegado en el VPS. Copias de lo anterior: compilación en `/root/voltac-systems-next-bedfc17`; datos de antes del editor de noticias en `/root/voltac-datos-4ac33de`. Para volver: en `/var/www/voltac-systems`, `git switch --detach bedfc17`, sustituir `apps/systems/.next` por la copia y `pm2 restart voltac-systems`. La base solo ganó columnas: no hace falta restaurar los datos, y hacerlo borraría lo registrado después. No usar la copia `c20050c`: es anterior al sitio nuevo.
- Panel `/admin/meetings` + agente local `agente-reuniones/` (ver su README).
- Decisiones: transcripción por los subtítulos de la plataforma (el PC no da para Whisper en vivo y así salen los nombres);
  Claude por suscripción con el CLI oficial, sin clave de API; calendario por iCal secreto; datos en `reuniones.db`.
- Corregida una carrera en `getDB()`: dos consultas en frío daban "database sys is already in use".
- Probado en un Meet real con una sola cuenta y voz sintética, con Claude real: subtítulos, recomendaciones, chat, acta y pendientes. Se corrigió el menú nuevo de subtítulos de Meet, la lista de participantes y la repetición de texto. **Sin probar:** varias personas hablando, sala de espera con anfitrión, Teams y Zoom.
### 2026-09-30 — Migración
- Movido desde `G:\My Drive\VOLTAC_SYSTEMS\VOLTAC\Website` a `VOLTAC_DEV\voltac\plataforma-voltac` (fuera de Google Drive).
- `node_modules` y `.next` no se copiaron: correr `npm install`.
- Revisar `.env` y rutas absolutas viejas (ver `_migracion\logs\*-rutas-viejas.txt`).
