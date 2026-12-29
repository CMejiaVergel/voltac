# Imágenes del sitio público de Voltac Systems

Las fotos actuales son de referencia. Vienen de Unsplash, cuya licencia permite uso comercial gratuito, y están
puestas para cambiarse por fotos propias sin tocar el diseño. Nadie de estas fotos trabaja en Voltac.

## Cómo se cambia una foto

```bash
node scripts/foto-sitio.mjs                          # lista los espacios y sus medidas
node scripts/foto-sitio.mjs obra ruta/a/la/foto.jpg  # recorta, reduce y guarda
```

El programa revisa el tamaño, recorta a la proporción del espacio, crea las versiones AVIF y WebP, y borra los datos
ocultos de la foto (lugar, fecha y equipo). Después hay que actualizar `alt`, `autor` y `origen` en
`apps/systems/src/content/imagenes.ts` y compilar.

Tres escenas se mueven con mapas medidos sobre la foto: `losa`, `tubo` y `muro`. Si se cambia una de ellas hay que
rehacer su mapa antes; el programa lo advierte.

## Reglas para todas

- **Tamaño.** Usa la cámara trasera del celular en la lente normal (1x), en la máxima resolución, sin zoom ni filtros. Si el iPhone la guarda en HEIC, expórtala en JPG.
- **Personas.** Pide autorización por escrito a quien aparezca. Todos con su dotación completa y bien puesta.
- **Marcas ajenas.** Que no se lean nombres de clientes, placas, letreros, documentos ni pantallas con datos. Pide permiso a la planta antes de fotografiar.
- **Naturalidad.** Gente que trabaja de verdad, sin posar. Es lo que le quita a la página el aire de banco de imágenes.
- **Color.** Cada escena tiene su propio color. Busca que la foto lo traiga desde la ropa, el equipo o la luz.
- **Imágenes generadas.** Sirven como ambiente. No las presentes como un proyecto entregado ni como parte del equipo.

## Espacios

### La bodega (`bodega`)

- **Dónde sale:** Portada del inicio, Quantycs Tools, y encabezado de la página de contacto.
- **Qué debe mostrar:** Un pasillo de bodega con herramientas, repuestos o gavetas en orden. Que el amarillo mande en la foto: es el color de Tools.
- **Encuadre:** Horizontal, a la altura de los ojos, con el pasillo hacia el fondo. La mitad izquierda sin detalles que compitan, porque ahí va el titular; la tableta tapa la parte derecha.
- **Luz:** Luz natural pareja, sin filtros.
- **Tamaño mínimo:** 1800 × 1200 px. Ideal: 3000 × 2000 px.
- **Al cambiarla:** Directo. El programa saca también el recorte vertical del celular.
- **Archivos:** `public/sitio/bodega/foto-{1000,1800}.{avif,webp}` y `alta-{600,1100}.{avif,webp}`
- **Referencia actual:** [@sulyok_imaging](https://unsplash.com/photos/InMD-APxayI), Unsplash

Prompt para generarla:

```text
A wide documentary photograph inside the tool crib of an industrial company. A long aisle runs to the back between steel shelves packed with bright yellow parts bins, coiled cables and power tools, all in order and slightly worn from daily use. Nobody is in frame. Eye-level 28mm lens at f/5.6, the shelves on the left soft and uncluttered. Even daylight from high windows. No readable labels, logos or text.
```

### El taller (`taller`)

- **Dónde sale:** Portada del inicio, Quantycs Maintenance («¿Cuándo se revisó este motor?») y página de servicios.
- **Qué debe mostrar:** Una persona del equipo que arregla un motor o una bomba con sus manos. Se ve el trabajo, no la pose.
- **Encuadre:** Horizontal. Las manos y el motor en el centro y un poco a la derecha. El lado izquierdo más oscuro, para el titular.
- **Luz:** De lado, como la de la puerta de un taller.
- **Tamaño mínimo:** 1800 × 1200 px. Ideal: 3000 × 2000 px.
- **Al cambiarla:** Directo. El programa saca también el recorte vertical del celular.
- **Archivos:** `public/sitio/taller/foto-{1000,1800}.{avif,webp}` y `alta-{600,1100}.{avif,webp}`
- **Referencia actual:** [@handora](https://unsplash.com/photos/W_V16LUnHYo), Unsplash

Prompt para generarla:

```text
A close documentary photograph of a Latin American maintenance technician in his forties kneeling on a workshop floor, both hands inside an open electric motor, focused on the bearing he is fitting. Rolled-up sleeves, grease on his forearms, hand tools within reach. 35mm lens at f/2.8, side light from a large open door, deep teal shadows on the left. Candid, unposed. No logos or readable text.
```

### La obra (`obra`)

- **Dónde sale:** Portada del inicio, Quantycs Projects.
- **Qué debe mostrar:** Dos personas con casco y arnés que arman la varilla de una torre, o un frente de obra que se reconozca de lejos.
- **Encuadre:** Horizontal, desde abajo y contra el cielo. Las personas a la derecha y cielo limpio a la izquierda, para el titular.
- **Luz:** Día claro.
- **Tamaño mínimo:** 1800 × 1311 px. Ideal: 3000 × 2185 px.
- **Al cambiarla:** Directo. El programa saca también el recorte vertical del celular.
- **Archivos:** `public/sitio/obra/foto-{1000,1800}.{avif,webp}` y `alta-{600,1100}.{avif,webp}`
- **Referencia actual:** [@jramos10](https://unsplash.com/photos/qvBYnMuNJ9A), Unsplash

Prompt para generarla:

```text
A low-angle documentary photograph of two Latin American ironworkers tying rebar on a tall column under construction, seen against a clear blue sky. Plain orange and yellow hard hats, harnesses clipped on, work gloves. The workers stand on the right third; open sky fills the left. 50mm lens at f/8, crisp midday light. Candid, unposed. No logos, banners or readable text.
```

### La mano con la tableta (`mano`)

- **Dónde sale:** Portada del inicio. La mano sostiene la tableta donde corren las cuatro pantallas.
- **Qué debe mostrar:** Una mano, de frente, que sostiene una tableta por el borde de abajo. Sin anillos ni reloj de marca.
- **Encuadre:** Vertical, con la mano completa y parte del antebrazo. Fondo liso.
- **Tamaño mínimo:** 820 × 1143 px, en PNG sin fondo.
- **Al cambiarla:** Con ajuste. Hay que alinear el borde de la tableta con los dedos en `escenas/portada.css`.
- **Archivos:** `public/sitio/mano/mano-{420,820}.{avif,webp}`
- **Referencia actual:** [@rpnickson](https://unsplash.com/photos/hLgYtX0rPgw), Unsplash

### El motor y la válvula en 3D (`motor`, `valvula/compuerta.bin`)

No son fotos: se dibujan en el navegador. El motor se modeló para esta página (`vistazos/motor-piezas.ts`). La válvula
sale de la «Biblioteca de equipos industriales» de Voltac: solo esa pieza, aligerada a 47 KB. Las imágenes
`motor/armado-720`, `motor/abierto-{800,1500}` y `valvula/entera` son el respaldo para equipos que no pueden dibujarlos.

### La obra vista desde el aire (`losa`)

- **Dónde sale:** Inicio, Quantycs Tools: «¿Quién tiene la herramienta?». Un recorte pequeño sale también en la pantalla de Quantycs Projects.
- **Qué debe mostrar:** Entre cinco y ocho personas del equipo reunidas sobre un piso grande y claro: una losa, un patio o una cubierta. Se ven sus sombras largas.
- **Encuadre:** Casi cuadrada, con dron a unos 12 metros de altura y la cámara inclinada 45 grados. El grupo ocupa una franja en el centro. La mitad de abajo queda lisa y clara: ahí se escribe la pregunta, en rojo, sobre el piso.
- **Luz:** Primera hora de la mañana, para que las sombras se alarguen.
- **Tamaño mínimo:** 2000 × 2048 px. Ideal: 3000 × 3072 px.
- **Al cambiarla:** Con ajuste. Hay que volver a ubicar a las personas y la pregunta escrita sobre el piso.
- **Archivos:** `public/sitio/losa/foto-{1200,2000}.{avif,webp}`
- **Referencia actual:** [@sunburned_surveyor](https://unsplash.com/photos/x-ghf9LjrVg), Unsplash

Prompt para generarla:

```text
An aerial documentary photograph taken by a drone about twelve meters high, camera tilted forty-five degrees. Seven engineering and construction professionals, Latin American men and women of different ages, stand in a loose line on a huge, freshly finished pale concrete slab. Plain hard hats in white, blue and yellow, lime and orange vests, work boots. Early morning sun from the upper right stretches their shadows long and diagonal across the smooth floor. 24mm equivalent lens, everything in focus from foreground to background. The group occupies a narrow band in the middle of the frame; the entire lower half is clean, empty concrete with faint trowel marks; the upper left corner shows calm, low-contrast rebar texture. Warm gray and pale cream with small saturated accents from the vests. Honest job-site realism, no readable text anywhere. Aspect ratio 1:1.
```

### El equipo conversando (`equipo`)

- **Dónde sale:** Página de servicios, control de herramientas.
- **Qué debe mostrar:** El mismo grupo de la foto anterior, más cerca, mientras conversa en la obra o en la planta.
- **Encuadre:** Vertical, desde unos 8 metros de altura. Las personas en la franja central; arriba y abajo se recorta un poco según la pantalla.
- **Luz:** Primera hora de la mañana.
- **Tamaño mínimo:** 1200 × 1500 px. Ideal: 1800 × 2250 px.
- **Al cambiarla:** Directo.
- **Archivos:** `public/sitio/losa/equipo-{760,1200}.{avif,webp}`
- **Referencia actual:** [@sunburned_surveyor](https://unsplash.com/photos/x-ghf9LjrVg), Unsplash

Prompt para generarla:

```text
A vertical aerial photograph from about eight meters high, camera tilted forty-five degrees. Six Latin American engineers and builders of different ages talk in a relaxed row on a pale concrete slab, seen from slightly behind and above, some with hands on hips, one pointing at the floor. Plain hard hats in white, blue and gray, lime and orange vests, jeans, worn work boots. Early sun from the right draws long, sharp shadows toward the bottom of the frame. 50mm equivalent lens at f/8, deep focus. The group sits in the central band, with exposed rebar above and clean concrete below. Warm gray palette with vivid vest colors, natural skin tones, slight film grain, documentary job-site feeling. No readable text on helmets or clothing. Aspect ratio 4:5.
```

### El archivo de papel (`archivo`)

- **Dónde sale:** Página de servicios, en los informes hechos a la medida.
- **Qué debe mostrar:** Un archivo de papel en uso: muebles llenos de carpetas y alguien que busca o copia a mano. La foto actual es de época y puede quedarse, porque muestra cómo era el trabajo antes.
- **Encuadre:** Horizontal, plano general a la altura de los ojos. Las personas en la mitad de abajo. El tercio de arriba sin detalles importantes: ahí van el título y la frase.
- **Luz:** Luz natural de ventana. El color no importa, porque la foto se imprime en tinta verde.
- **Tamaño mínimo:** 2000 × 1597 px. Ideal: 3000 × 2396 px.
- **Al cambiarla:** Directo. La herramienta aplica la tinta verde.
- **Archivos:** `public/sitio/archivo/foto-{1200,2000}.{avif,webp}`
- **Referencia actual:** [@smithsonian](https://unsplash.com/photos/1DmEae_U42k), Unsplash

Prompt para generarla:

```text
A wide documentary photograph of a working paper archive in a Latin American company office. Tall wooden and metal filing cabinets cover the walls, desks are buried under folders, two clerks in their fifties copy figures by hand while a third person searches an open drawer. Eye-level 35mm lens at f/8, so every drawer edge stays sharp. Soft daylight enters through tall windows on the right, leaving gentle shadows under the desks and a little dust in the air. Worn paper edges, stained wood, ink pads, a wall clock. The people stay in the lower half of the frame; the upper third is plain ceiling and bright, uncluttered wall. Neutral black and white photograph with a full tonal range and fine film grain, meant to be tinted later. Every paper shows only illegible marks. Aspect ratio 5:4.
```

### El tubo principal (`tubo`)

- **Dónde sale:** Portada del inicio, Quantycs Digital Twins («¿Qué válvula es esta?») y página de servicios.
- **Qué debe mostrar:** Un puente de tuberías o una línea de proceso con un tubo principal de color vivo, que cruza la foto completa sin que nada lo tape.
- **Encuadre:** Horizontal, desde abajo y contra el cielo. El tubo entra por la izquierda y sale por la derecha. Cielo limpio arriba a la derecha, donde va la pregunta. Después, la página aclara el lado izquierdo para poner el texto.
- **Luz:** Cielo nublado parejo, sin contraluz.
- **Tamaño mínimo:** 2400 × 1600 px. Ideal: 3600 × 2400 px.
- **Al cambiarla:** Con ajuste. Hay que rehacer la máscara y el recorrido del tubo, que es por donde se mueve el líquido.
- **Archivos:** `public/sitio/tubo/foto-{1400,2400}.{avif,webp}` y, para el celular, `alta-{600,1100}.{avif,webp}`
- **Referencia actual:** [@martinadams](https://unsplash.com/photos/a_PDPUPuNZ8), Unsplash

Prompt para generarla:

```text
A clean industrial photograph of an elevated steel pipe bridge seen from below against an even, pale overcast sky. One single main pipe painted saturated magenta runs without interruption from the upper left edge, bends down near the right side and leaves through the right edge; nothing crosses in front of it. Dark steel trusses and smaller gray pipes support it from underneath. 85mm lens at f/8, camera level, compressed perspective, crisp edges. Flat, diffused daylight with a soft highlight along the top of the pipe, visible weld seams, flanges and bolts. The whole upper right area above the pipe is empty pale gray sky, reserved for typography. Palette of magenta, charcoal and cloud gray. Realistic engineering photography, all surfaces blank without lettering. Aspect ratio 3:2.
```

### Persona que inspecciona (`inspeccion`)

- **Dónde sale:** Inicio, Quantycs Projects («¿Cómo va la obra?»), y página de servicios.
- **Qué debe mostrar:** Una persona del equipo registra una inspección en una tableta. Casco, chaleco y guantes limpios, mirada en la pantalla.
- **Encuadre:** De la cintura hacia arriba, girada hacia la derecha. Casco, codos y tableta completos dentro de la foto. Fondo liso, de un color que no esté en la ropa, a dos metros de la pared.
- **Luz:** Pareja y suave, sin sombras fuertes en la cara.
- **Tamaño mínimo:** 1200 × 1251 px. Ideal: 1800 × 1877 px.
- **Al cambiarla:** Directo si llega en PNG sin fondo. Si no, Claude recorta el fondo.
- **Archivos:** `public/sitio/personas/inspeccion-{700,1200}.{avif,webp}`
- **Referencia actual:** [@fotospk](https://unsplash.com/photos/uxh0dbmNoWc), Unsplash

Prompt para generarla:

```text
A waist-up studio photograph of a Latin American safety inspector in her thirties with short dark hair, wearing a plain yellow hard hat and a lime high-visibility vest over a black T-shirt. She fills in an inspection on a tablet held at waist height, eyes on the screen, brow slightly focused, three-quarter view facing right. The complete helmet, both elbows and the whole tablet stay inside the frame. 70mm lens at f/5.6, eye level. Soft, even light from a large source at the front left, without hard shadows on the face. Real skin texture, vest creases, small scratches on the tablet case. The background is one plain, evenly lit, uniform blue with no shadow, made for a clean cut-out. The tablet screen is dark, with no readable content. Aspect ratio 1:1.
```

### Persona que revisa el avance (`tableta`)

- **Dónde sale:** Inicio, Quantycs Projects («¿Cómo va la obra?»).
- **Qué debe mostrar:** Una persona del equipo consulta el avance de la obra en la tableta.
- **Encuadre:** De la cintura hacia arriba, girada hacia la izquierda, con la tableta a la izquierda. Mismo fondo liso y misma luz de la foto anterior.
- **Luz:** Pareja y suave.
- **Tamaño mínimo:** 1200 × 1433 px. Ideal: 1800 × 2150 px.
- **Al cambiarla:** Directo si llega en PNG sin fondo. Si no, Claude recorta el fondo.
- **Archivos:** `public/sitio/personas/tableta-{700,1200}.{avif,webp}`
- **Referencia actual:** [@fotospk](https://unsplash.com/photos/QPRAhc5AqXg), Unsplash

Prompt para generarla:

```text
A waist-up studio photograph of a Latin American maintenance supervisor in his forties, gray at the temples, wearing a plain white hard hat and an orange high-visibility vest over a light blue shirt with rolled sleeves. He checks a work order on a tablet with one finger, head tilted down, three-quarter view facing left, the tablet reaching toward the left edge. The complete helmet, both elbows and the whole tablet stay inside the frame. 70mm lens at f/5.6, eye level. Soft, even light from a large source at the front right, without hard shadows on the face. Real skin pores, stubble, fabric creases. The background is one plain, evenly lit, uniform green with no shadow, made for a clean cut-out. The tablet screen is dark, with no readable content. Aspect ratio 4:5.
```

### Persona que anota en papel (`carpeta`)

- **Dónde sale:** Inicio, Quantycs Projects («¿Cómo va la obra?»), y encabezado de noticias.
- **Qué debe mostrar:** Una persona de planta que todavía anota en una planilla. Es el «antes» de los programas.
- **Encuadre:** Vertical, de frente, de la cintura hacia arriba, con la carpeta a la altura del pecho. Mismo fondo liso.
- **Luz:** Pareja y suave.
- **Tamaño mínimo:** 1139 × 1677 px. Ideal: 1700 × 2503 px.
- **Al cambiarla:** Directo si llega en PNG sin fondo. Si no, Claude recorta el fondo.
- **Archivos:** `public/sitio/personas/carpeta-{700,1139}.{avif,webp}`
- **Referencia actual:** [@fotospk](https://unsplash.com/photos/rDgv5Q1J6js), Unsplash

Prompt para generarla:

```text
A vertical waist-up studio photograph of a Latin American field operator in his late twenties wearing a plain white hard hat, a navy blue coverall and orange work gloves. He writes by hand on a sheet held by an orange clipboard at chest height, eyes down on the paper, front view, quiet concentration. The complete helmet and both elbows stay inside the frame. 70mm lens at f/5.6, eye level. Soft, even light from a large source at the front, without hard shadows on the face. Real skin texture, slightly faded coverall fabric, visible stitching. The background is one plain, evenly lit, uniform light green with no shadow, made for a clean cut-out. The sheet shows only illegible handwriting. Aspect ratio 2:3.
```

### Algo que se pueda contar (`muro`)

- **Dónde sale:** Inicio, «¿Y si lo nuestro es distinto?», y página de servicios.
- **Qué debe mostrar:** Elementos iguales apilados en filas y en varios colores: contenedores, estibas, tanques o cajas. Quien visita la página intenta contar los de un color.
- **Encuadre:** Horizontal y completamente de frente, sin perspectiva. La pared ocupa el centro; cielo limpio arriba para el título y suelo abajo para la respuesta.
- **Luz:** Día claro, sol de frente.
- **Tamaño mínimo:** 2200 × 1467 px. Ideal: 3300 × 2200 px.
- **Al cambiarla:** Con ajuste. Hay que volver a contar los elementos y marcar dónde está cada uno.
- **Archivos:** `public/sitio/contenedores/foto-{1400,2200}.{avif,webp}`
- **Referencia actual:** [@justmejuliee](https://unsplash.com/photos/Izgf00cJd5I), Unsplash

Prompt para generarla:

```text
A perfectly frontal architectural photograph of a wall of stacked shipping containers in a port, seven rows high and about fifteen columns wide, seen straight on with no perspective on the front face. The containers are orange, rust red, navy blue, green and pale aqua, irregularly distributed, and the blue ones are easy to count. Plain corrugated faces without logos or lettering. 100mm lens at f/11, tripod, everything in focus. Clear midday light from behind the camera, small shadows inside the corrugations, realistic dents and rust streaks. Blue sky with thin clouds fills the top quarter of the frame, a strip of grass and asphalt fills the bottom fifth. Saturated, honest color, documentary port photography. Aspect ratio 3:2.
```

### El equipo de Voltac (pendiente) (`gente`)

- **Dónde sale:** Inicio, «Un equipo que conoce el campo, la industria y la tecnología».
- **Qué debe mostrar:** El equipo completo de Voltac, en campo o en el taller, como si hiciera una pausa en el trabajo. Es la foto con más peso de toda la página.
- **Encuadre:** Horizontal, de la rodilla hacia arriba. El grupo junto y en el centro, porque a los lados se recorta: en computador se ve un cuadrado y en celular una franja ancha. Aire sobre las cabezas.
- **Luz:** Mañana o final de la tarde, con la cara iluminada de lado.
- **Tamaño mínimo:** 2200 × 1650 px. Ideal: 3300 × 2475 px.
- **Al cambiarla:** Directo. Reemplaza la vista aérea y el retrato que hoy ocupan ese lugar.
- **Archivos de hoy:** `public/sitio/equipo/carlos-480.{avif,webp}` sobre `aerea`, en `escenas/Quien.tsx`.
- **Nota:** Esta no conviene generarla con inteligencia artificial: representa a la gente de Voltac. Mientras llega, hay un retrato provisional.

### El final del turno (`salida`)

- **Dónde sale:** Inicio, última pantalla, donde la persona cuenta su caso.
- **Qué debe mostrar:** Una persona termina el turno y camina con el casco puesto, a contraluz del atardecer.
- **Encuadre:** Horizontal. La persona de perfil en el tercio izquierdo. La mitad derecha oscura y sin detalles: ahí se escribe la pregunta del visitante.
- **Luz:** Última luz del día, por detrás o de lado.
- **Tamaño mínimo:** 2200 × 1467 px. Ideal: 3300 × 2200 px.
- **Al cambiarla:** Directo.
- **Archivos:** `public/sitio/salida/foto-{1200,2200}.{avif,webp}`
- **Referencia actual:** [@infinara](https://unsplash.com/photos/ApthFQI_9bo), Unsplash

Prompt para generarla:

```text
A cinematic documentary photograph of a Latin American plant worker in his thirties walking home at the end of a shift, seen in profile in the left third of the frame. He still wears a plain orange hard hat and a long-sleeved yellow work shirt, arms relaxed, tired but at ease. The last sunlight of the day hits a ribbed metal shutter behind him and leaves his face mostly in shadow. 50mm lens at f/2.8, eye level, slight background blur. Deep amber highlights, brown and near-black shadows, dust floating in the light, wet patches on the ground. The right half of the frame falls into deep brown shadow with almost no detail, reserved for typography. Natural film grain, no readable text or logos. Aspect ratio 3:2.
```

### La planta de noche (`noche`)

- **Dónde sale:** Pie de todas las páginas.
- **Qué debe mostrar:** Una planta, un puerto o una zona industrial encendida de noche, sin gente.
- **Encuadre:** Horizontal. Las luces en la mitad de abajo y cielo negro arriba. La esquina superior izquierda bien oscura: ahí van los datos de contacto.
- **Luz:** Noche cerrada. Con trípode y exposición larga.
- **Tamaño mínimo:** 2200 × 1469 px. Ideal: 3300 × 2204 px.
- **Al cambiarla:** Directo.
- **Archivos:** `public/sitio/noche/foto-{1200,2200}.{avif,webp}`
- **Referencia actual:** [@toowaaw](https://unsplash.com/photos/qObu9oxpjSs), Unsplash

Prompt para generarla:

```text
A long-exposure night photograph of a fully lit industrial plant seen from outside at ground level. Hundreds of small white, amber and blue lights run along towers, pipe racks, stairways and tanks, with faint reflections on wet asphalt. 35mm lens at f/11, thirty seconds on a tripod, perfectly sharp structures, small starbursts on the brightest lamps. A pure black sky covers the upper half of the frame, and the whole upper left quarter is completely dark and empty for typography. Cool steel blues and warm amber points, deep blacks, realistic haze from a distant vent. No people, no signs, no readable text. Honest industrial night photography. Aspect ratio 3:2.
```

### Manos en el trabajo (`valvula`)

- **Dónde sale:** Encabezado de la página de proyectos.
- **Qué debe mostrar:** Una mano que opera una válvula, un tablero o un instrumento, de cerca y en uso.
- **Encuadre:** Horizontal. La mano y la pieza entre el centro y la mitad de arriba. La mitad inferior oscura y sin detalles: ahí van el título y la introducción.
- **Luz:** Tenue y de lado.
- **Tamaño mínimo:** 2200 × 1467 px. Ideal: 3300 × 2200 px.
- **Al cambiarla:** Directo.
- **Archivos:** `public/sitio/valvula/foto-{1200,2200}.{avif,webp}`
- **Referencia actual:** [@ginnta](https://unsplash.com/photos/RWkyNIg5psk), Unsplash
- **Nota:** Encabeza los trabajos entregados: conviene que sea de un trabajo propio y no generada.

### El laberinto (`aerea`)

- **Dónde sale:** Inicio, detrás de la presentación del equipo, y página que aparece cuando una dirección no existe.
- **Qué debe mostrar:** Una planta o un patio visto exactamente desde arriba, lleno de tuberías y caminos, como un laberinto.
- **Encuadre:** Horizontal, con el dron mirando recto hacia abajo. Detalle parejo en toda la foto.
- **Luz:** Mañana, con sombras cortas.
- **Tamaño mínimo:** 2200 × 1467 px. Ideal: 3300 × 2200 px.
- **Al cambiarla:** Directo.
- **Archivos:** `public/sitio/aerea/foto-{1200,2200}.{avif,webp}`
- **Referencia actual:** [@chuttersnap](https://unsplash.com/photos/_EFvjSgbw1c), Unsplash

Prompt para generarla:

```text
A perfectly vertical, top-down aerial photograph of an industrial plant that reads like a maze: white, teal and rust-colored pipes turning at right angles between tanks, fans, walkways and gray equipment roofs. Drone at about sixty meters, 35mm equivalent lens, camera pointing straight down, no horizon, everything in focus. Mid-morning sun creates short, crisp shadows that give height to every pipe. Dense, evenly distributed detail across the whole frame, with no single focal point. Muted concrete gray and white with accents of teal and oxide red, realistic stains and weathering. No people, no vehicles with markings, no readable text. Technical survey photography. Aspect ratio 3:2.
```

### Las fotos del video (`public/video/quantycs*.mp4`)

El video de la portada también usa fotos de referencia de Unsplash. Para cambiarlas hay que volver a armar el video;
el proyecto está en la carpeta `pagina-web/video-portada` de la máquina de contenido, con sus instrucciones.
Lo ideal es reemplazarlas por fotos propias con la misma idea y personas del equipo o de una obra que lo autorice.

| Momento | Foto | Autor |
|---|---|---|
| Portada y primera pregunta | Tablero con taladros | [@ryno_marais](https://unsplash.com/photos/c3wqDVRmtj4) |
| Segunda pregunta | Manos en un motor (se borró la marca de la placa) | [@handora](https://unsplash.com/photos/W_V16LUnHYo) |
| Tercera pregunta | Mano en el volante de una válvula | [@ginnta](https://unsplash.com/photos/RWkyNIg5psk) |
| Cuarta pregunta | Cuadrilla con un mazo | [@arronchoi](https://unsplash.com/photos/fYD54gVXFGM) |
| La pantalla de Quantycs | Mano con tableta | [@rpnickson](https://unsplash.com/photos/hLgYtX0rPgw) |
| Quantycs Tools | Manos con celular (tres fotos) | [@mediamodifier](https://unsplash.com/photos/voRfgeyiBKA) |
| Quantycs Tools | Persona encargada con tableta | [@fotospk](https://unsplash.com/photos/QPRAhc5AqXg) |
| Quantycs Maintenance | Técnico con casco | [@mkumbwajr](https://unsplash.com/photos/N_nAAwnBDy8) |
| Quantycs Digital Twins | Mano sobre un tablero digital | [@thisisengineering](https://unsplash.com/photos/Bg0Geue-cY8) |
| Quantycs Projects | Amarre de varilla | [@madseneqvist](https://unsplash.com/photos/J9jYy9S1zAk) |
| Quantycs Projects | Persona que sube por la varilla | [@jramos10](https://unsplash.com/photos/Pj4je7OjrME) |
| Quantycs Projects | Dos personas en una torre | [@jramos10](https://unsplash.com/photos/qvBYnMuNJ9A) |
| Quantycs Projects | Trabajo en la placa | [@etiennegirardet](https://unsplash.com/photos/sgYamIzhAhg) |
| Quantycs Projects | Cuadrilla en una estructura | [@simkimhort](https://unsplash.com/photos/t5j-XCZDSfw) |
| Quantycs Projects | Personas en una viga de acero | [@jeriden94](https://unsplash.com/photos/niSnhfMjiMI) |
| Quantycs Projects | Techo de una casa en construcción | [@randyfath](https://unsplash.com/photos/ymf4_9Y9S_A) |
| Quantycs Projects | Personas con casco al final del día | [@wasifboi](https://unsplash.com/photos/fBtNXtM4o3k) |
| A la medida | Pescador con atarraya | [@nila1992](https://unsplash.com/photos/MtJex3G6m6U) |
| A la medida | Florista | [@farmsteadphoto](https://unsplash.com/photos/ZuhXK3lxL8Y) |
| A la medida | Apicultura | [@hiveboxx](https://unsplash.com/photos/65icrs88YYs) |
| Cierre | Ingeniera (se borraron las marcas del casco y la camisa) | [@righteous18g](https://unsplash.com/photos/ZH8Rsiz34t0) |

### Las noticias

Estas no están en el código: se cambian desde el panel, en **Noticias**, sin publicar el sitio. La portada va en la pestaña
«Portada y datos» y las de adentro son bloques «Foto con pie», que guardan también el nombre del autor.

- **Tamaño:** 1920 × 1280 px (3:2) para la portada y 1800 px de ancho para las de adentro. El panel las aligera solo.
- **Encuadre de la portada:** lo importante en el centro. En la tarjeta de la lista se recorta por arriba y por abajo.
- **Fondo:** si la portada es un dibujo o un modelo 3D, que tenga el mismo color con el que abre el artículo.
- **Personas:** quien aparezca en una foto de Unsplash no es del equipo. El pie dice qué se ve, nunca «nuestro equipo».

| Artículo | Portada | Foto de adentro |
|---|---|---|
| ¿Qué es una caldera? | Modelo 3D propio | Persona que revisa una máquina, [@tecnic](https://unsplash.com/@tecnic) |
| ¿Qué es un P&ID? | Dibujo propio con la válvula en 3D | Mano en el volante de una válvula, [@ginnta](https://unsplash.com/photos/RWkyNIg5psk) |
| Simbiosis industrial | Modelo 3D propio | Tubo principal, [@martinadams](https://unsplash.com/photos/a_PDPUPuNZ8) |
| Mantenimiento | Persona en un torno, [@rawanyasser](https://unsplash.com/photos/q7BWdtueSBQ) | Personas que reparan un engranaje, [@kennyzhang29](https://unsplash.com/photos/nJo5fYZ_OK0) |
| Control de herramientas | Pared con herramientas, [@ryno_marais](https://unsplash.com/photos/c3wqDVRmtj4) | Persona que lee un código, [@covasoftware](https://unsplash.com/photos/QyFMymchZDE) |
| Curva S | Dos personas entre varillas, [@simkimhort](https://unsplash.com/@simkimhort) | Amarre de varilla, [@madseneqvist](https://unsplash.com/photos/J9jYy9S1zAk) |
| Gemelo digital, modelo 3D y SCADA | Modelo 3D propio | Persona que lee una etiqueta, [@mkumbwajr](https://unsplash.com/photos/N_nAAwnBDy8) |
| Cobro por carbono | Dos personas en un puerto, [@harisillahi](https://unsplash.com/photos/V89PqZteK-k) | Persona de espaldas en un galpón, [@cmrcn_](https://unsplash.com/@cmrcn_) |
| Accidentes mayores | Ingeniera (se borraron las marcas del casco y de la cinta), [@righteous18g](https://unsplash.com/photos/ZH8Rsiz34t0) | Persona en una pasarela, [@thewonderingvlad](https://unsplash.com/@thewonderingvlad) |
| Realidad virtual | Persona con gafas y guantes, [@xrexpo](https://unsplash.com/@xrexpo) | Persona con gafas, [@hammerandtusk](https://unsplash.com/@hammerandtusk) |

Los modelos 3D de las portadas son los mismos que el lector gira dentro del artículo (`src/components/sitio/articulo/interactivos`).
La caldera, el parque y el taller se hicieron para el sitio; la válvula sale de la biblioteca 3D de Voltac.

### Índice de servicios (`puerta-*`)

Seis recortes verticales de 860 × 946 px, uno por solución, en `public/sitio/puertas/`. En computador se ve la franja
central y en celular el ancho completo, así que lo importante va en el centro. Hoy son recortes de las fotos de arriba.

- `puerta-herramientas`: personas que conversan en el sitio.
- `puerta-mantenimiento`: manos que arreglan un motor.
- `puerta-informes`: papel, carpetas o un archivo.
- `puerta-planta`: una tubería o un equipo en marcha.
- `puerta-obras`: una persona con una tableta.
- `puerta-medida`: elementos iguales en filas.

### Portadas que se suben desde el panel

- **Proyectos:** 2100 × 900 px en horizontal. En celular se recorta a 4:3, así que lo importante va en el centro.
- **Noticias:** 1800 × 1200 px en horizontal (3:2).
