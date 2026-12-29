# Registrar voltac.com.co en Google Search Console

Search Console registra la página web, no la marca. Sirve para tres cosas: decirle a Google que el sitio es de la empresa, entregarle la lista de páginas y ver con qué búsquedas llega la gente. Es gratis.

Los nombres de botones se comprobaron en la ayuda de Google y de Hostinger el 28 de diciembre de 2026. Si alguno cambió, busca el más parecido.

## Antes de empezar

- Un computador con dos pestañas abiertas: una para Google y otra para Hostinger.
- **La cuenta de Google de la empresa.** El sitio queda atado a esa cuenta: usa una que no se vaya a perder.
- La entrada al panel de Hostinger, donde está el DNS del dominio.

## 1. Agregar el sitio en Google

1. Abre <https://search.google.com/search-console/welcome> y entra con la cuenta de la empresa.
2. Si ya hay otros sitios en esa cuenta, abre la lista de arriba a la izquierda, pulsa **+ Añadir propiedad** y escoge **Propiedad de sitio web**.
3. Escoge la opción de **dominio**, no la de prefijo de URL. La de dominio cubre todas las direcciones: con `www`, sin `www`, `http` y `https`.
4. Escribe `voltac.com.co`. Sin `https://`, sin `www` y sin nada después.
5. Google abre una ventana para confirmar que el dominio es de la empresa. Deja el tipo de registro en **TXT** y, si pregunta por el proveedor, escoge **Cualquier proveedor de DNS**.
6. Copia el código. Empieza por `google-site-verification=`. Se copia completo, con esa parte incluida.
7. Deja esa pestaña abierta.

## 2. Poner el código en Hostinger

1. En la otra pestaña, entra a <https://hpanel.hostinger.com>.
2. Abre **Dominios**, escoge `voltac.com.co` en **Mis dominios** y, en el menú de la izquierda, **DNS/Nameservers**. Quédate en **Registros DNS**.
3. Llena el formulario:

   | Campo | Qué va |
   | :--- | :--- |
   | Tipo | `TXT` |
   | Nombre | `@` |
   | Contenido (o Valor) | El código de Google, completo |
   | TTL | Como está (14400) |

4. Pulsa **Agregar registro**.

**No borres ni cambies nada de lo que ya está.** Hay otro registro TXT que empieza por `v=spf1`: es el del correo. Los dos conviven. Tampoco uses las opciones de restablecer o reemplazar toda la zona: borran los registros de la página y del correo.

## 3. Verificar

1. Vuelve a la pestaña de Google y pulsa **Verificar**.
2. Si dice que no encuentra el registro, casi siempre es cuestión de tiempo. Espera una hora y pulsa **Verificar** otra vez. Hostinger avisa que puede tardar hasta 24 horas y Google, que a veces son dos o tres días.
3. Si cerraste la ventana, escoge `voltac.com.co` en la lista de arriba a la izquierda: ahí sigue el botón **Verificar**.
4. **No borres el código de Hostinger después.** Google lo vuelve a revisar y, si no está, quita el acceso.

Para saber si el código ya se ve desde afuera: `nslookup -type=TXT voltac.com.co 8.8.8.8`. Deben salir los dos textos, el de `v=spf1` y el de `google-site-verification`.

## 4. Entregar la lista de páginas

1. En el menú de la izquierda, abre **Sitemaps** (o <https://search.google.com/search-console/sitemaps>).
2. En **Añadir un sitemap**, escribe la dirección completa: `https://voltac.com.co/sitemap.xml`.
3. Pulsa **Enviar**.
4. El estado debe quedar en **Correcto**. Si dice **No se ha podido obtener**, revisa que la dirección esté bien escrita y vuelve a mirar al día siguiente.

Esa lista se actualiza sola: cada artículo que se publica desde el panel entra ahí. No hay que volver a enviarla.

### Un artículo por día, con su video

Google limita cuántas direcciones se le pueden pedir a mano cada día. Por eso van de a una: el día que sale el video de un artículo en redes, se pega la dirección de ese artículo arriba en Search Console y se toca «Solicitar indexación». El orden de los diez está en `_herramientas/creador-contenido/pagina-web/blog/videos/entregas/PLAN.md`.


## 5. Pedir que revise primero lo importante

1. En la barra de arriba, pega una dirección completa y pulsa Intro.
2. «La URL no está en Google» es normal al comienzo. Pulsa **Solicitar indexación** y espera a que termine.
3. Repite con las demás, en este orden:

   ```text
   https://voltac.com.co/
   https://voltac.com.co/blog
   https://voltac.com.co/servicios
   https://voltac.com.co/blog/que-es-una-caldera
   https://voltac.com.co/blog/que-es-un-pid
   https://voltac.com.co/blog/control-de-herramientas
   https://voltac.com.co/blog/mantenimiento-correctivo-preventivo-predictivo
   https://voltac.com.co/blog/gemelo-digital-modelo-3d-scada
   https://voltac.com.co/blog/curva-s
   https://voltac.com.co/blog/simbiosis-industrial
   https://voltac.com.co/blog/accidentes-mayores-informe-de-seguridad
   https://voltac.com.co/blog/cobro-por-carbono-en-la-frontera
   https://voltac.com.co/blog/realidad-virtual-entrenamiento-seguridad
   ```

Hay un límite diario y Google no dice de cuánto es. Si lo pasas, sigue al otro día. Pedir la misma página dos veces no la acelera.

## 6. Qué esperar

- Google tarda entre unos días y unas semanas en revisar las páginas, y no garantiza que todas aparezcan.
- Los datos empiezan a verse a los pocos días. Una vez por semana, mira **Rendimiento** (con qué búsquedas llega la gente) e **Indexación de páginas** (cuáles están y cuáles no, con el motivo).
- Para ver qué hay ya en Google, busca `site:voltac.com.co`.

## 7. Opcional

- **Otra persona con acceso:** **Ajustes** → **Usuarios y permisos** → **Añadir usuario**.
- **Bing:** en <https://www.bing.com/webmasters>, en la página de sitios, **Import** trae el sitio desde Search Console sin volver a verificar nada.
- **ChatGPT no tiene un registro.** Su buscador (`OAI-SearchBot`) necesita permiso para leer la página, y ya lo tiene en `robots.txt`.

## Si el DNS no se deja

En el paso 1 escoge **prefijo de URL**, escribe `https://voltac.com.co/` y usa el método **Etiqueta HTML**. Google da una línea para poner en la página: se agrega en `apps/systems/src/app/layout.tsx` (`metadata.verification.google`), se despliega y se pulsa **Verificar**. Ese código no es secreto. Tiene una desventaja: solo cubre esa dirección.

## Fuentes

- Google: [agregar una propiedad](https://support.google.com/webmasters/answer/34592?hl=es), [verificarla](https://support.google.com/webmasters/answer/9008080?hl=es), [Sitemaps](https://support.google.com/webmasters/answer/7451001?hl=es), [tareas principales](https://support.google.com/webmasters/answer/10351509?hl=es), [pedir que vuelva a rastrear](https://developers.google.com/search/docs/crawling-indexing/ask-google-to-recrawl?hl=es) y [usuarios y permisos](https://support.google.com/webmasters/answer/7687615?hl=es).
- Hostinger: [registros DNS](https://www.hostinger.com/es/support/1583249-como-administrar-los-registros-dns-en-hostinger/) y [Search Console](https://www.hostinger.com/support/3692620-how-to-add-a-domain-to-google-search-console/).
- Bing: [agregar y verificar un sitio](https://www.bing.com/webmasters/help/add-and-verify-site-12184f8b). OpenAI: [sus robots](https://developers.openai.com/api/docs/bots).
