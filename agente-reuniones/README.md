# Asistente de reuniones

Entra a Google Meet, Teams y Zoom como un participante más, transcribe y le pasa todo al módulo **Meetings** del panel.
Corre en el PC del dueño, no en el servidor: ahí está la sesión de Claude y ahí se abre el navegador.

```
Google Calendar ──► asistente (este PC) ──► panel (/admin/meetings)
                      │  Chrome: entra y lee los subtítulos
                      └  Claude: recomendaciones, chat y acta, con tu plan
```

## Puesta en marcha

1. `npm install` en esta carpeta.
2. Copia `.env.example` como `.env`.
3. En el panel, **Meetings > Conectar asistente > Crear clave**. Va en `PANEL_CLAVE`.
4. `npm run claude -- auth login` para iniciar sesión con tu plan de Claude. La sesión vence cada cierto tiempo; el panel avisa.
5. `npm run cuenta` y entra con la cuenta de Google del asistente. Conviene una aparte, con un nombre que diga que transcribe.
   En Meet, activa una vez los subtítulos y elige español: queda guardado.
6. Google Calendar > Configuración > tu calendario > **Dirección secreta en formato iCal**. Va en `CALENDARIO_ICS`.
7. `npm run revisar` comprueba panel, calendario y Claude.
8. `npm start`, o doble clic en `Abrir-Asistente.bat`. Tiene que estar abierto para entrar a las reuniones.

`npm run simular` recorre todo con una reunión de mentira. Con `-- --sin-claude` no gasta plan.

## Llevar una reunión a Claude

El botón **Copiar contexto** da el Markdown para pegarlo en una sesión nueva. O, para que Claude lea las reuniones solo:

```
npm run claude -- mcp add --scope user voltac-meetings -- node RUTA_COMPLETA/agente-reuniones/src/mcp.mjs
```

## Consumo de Claude

Durante la reunión se consulta cada 75 s y solo si se han dicho al menos 60 palabras nuevas. Se manda lo nuevo más el
resumen anterior, no la transcripción entera, así que el costo por consulta no crece con la duración. El chat sí manda la
transcripción (hasta unos 10.000 tokens) y el acta la manda completa, una vez. Se ajusta en `.env`.

Se usa el Claude Code oficial con la cuenta del dueño, para su uso. **No** sirve para dar el servicio a clientes: eso exige
clave de API según las condiciones de Anthropic.

## Límites

- **Sin subtítulos no hay transcripción.** En Teams y Zoom el anfitrión puede tenerlos apagados. El panel lo dice.
- Alguien tiene que admitir al asistente si la reunión tiene sala de espera.
- Una reunión a la vez.
- Los nombres son los que muestra la llamada. Si dos personas comparten micrófono, salen como una.
- En Zoom, el subtítulo flotante no dice quién habla: se usa el orador activo, que puede fallar en los cambios rápidos.
- Meet, Teams y Zoom cambian sus páginas sin avisar. Si deja de entrar o de transcribir, el arreglo está en
  `src/plataformas.mjs`.
- Avisa a los participantes de que se transcribe (Ley 1581 de 2012).
